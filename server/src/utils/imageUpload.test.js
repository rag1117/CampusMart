import assert from 'node:assert/strict';
import test from 'node:test';
import {
  detectImageFormat,
  MAX_IMAGE_SIZE_BYTES,
  MAX_IMAGES_PER_LISTING,
  validateImageFiles,
} from './imageValidation.js';
import {
  deleteUnreferencedCloudinaryImages,
  uploadListingImages,
} from './cloudinary.js';

export function makeJpegBuffer(extra = 'jpegdata') {
  return Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10]), Buffer.from(extra)]);
}

export function makePngBuffer(extra = 'pngdata') {
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    Buffer.from(extra),
  ]);
}

export function makeWebpBuffer(extra = 'VP8 data') {
  return Buffer.concat([
    Buffer.from('RIFF'),
    Buffer.from([0x24, 0x00, 0x00, 0x00]),
    Buffer.from('WEBP'),
    Buffer.from(extra),
  ]);
}

test('detectImageFormat identifies JPEG, PNG, and WEBP magic bytes and rejects non-images', () => {
  assert.equal(detectImageFormat(makeJpegBuffer()), 'jpeg');
  assert.equal(detectImageFormat(makePngBuffer()), 'png');
  assert.equal(detectImageFormat(makeWebpBuffer()), 'webp');
  assert.equal(detectImageFormat(Buffer.from('<html>not an image</html>')), null);
  assert.equal(detectImageFormat(Buffer.from('%PDF-1.7 sample pdf')), null);
  assert.equal(detectImageFormat(Buffer.from('<svg></svg>')), null);
  assert.equal(detectImageFormat(Buffer.from('short')), null);
});

test('validateImageFiles enforces count, 5 MB limit, MIME type, and actual content', () => {
  const validFive = [
    { buffer: makeJpegBuffer(), size: 100, mimetype: 'image/jpeg' },
    { buffer: makePngBuffer(), size: 100, mimetype: 'image/png' },
    { buffer: makeWebpBuffer(), size: 100, mimetype: 'image/webp' },
    { buffer: makeJpegBuffer(), size: 100, mimetype: 'image/jpg' },
    { buffer: makePngBuffer(), size: 100, mimetype: 'image/png' },
  ];

  assert.doesNotThrow(() => validateImageFiles(validFive, 0));

  assert.throws(
    () =>
      validateImageFiles(
        [...validFive, { buffer: makeJpegBuffer(), size: 100, mimetype: 'image/jpeg' }],
        0
      ),
    new RegExp(`at most ${MAX_IMAGES_PER_LISTING}`)
  );

  assert.throws(
    () => validateImageFiles([{ buffer: makeJpegBuffer(), size: 100, mimetype: 'image/jpeg' }], 5),
    new RegExp(`at most ${MAX_IMAGES_PER_LISTING}`)
  );

  assert.throws(
    () =>
      validateImageFiles([
        {
          buffer: Buffer.alloc(MAX_IMAGE_SIZE_BYTES + 1, 0xff),
          size: MAX_IMAGE_SIZE_BYTES + 1,
          mimetype: 'image/jpeg',
        },
      ]),
    /5 MB/
  );

  assert.throws(
    () =>
      validateImageFiles([
        { buffer: Buffer.from('not-a-real-image'), size: 16, mimetype: 'image/gif' },
      ]),
    /JPG, JPEG, PNG, and WEBP/
  );

  assert.throws(
    () =>
      validateImageFiles([
        { buffer: Buffer.from('plain text masquerading as jpg'), size: 30, mimetype: 'image/jpeg' },
      ]),
    /not a valid JPG, PNG, or WEBP/
  );
});

test('uploadListingImages rolls back already-uploaded assets on partial failure', async () => {
  const destroyed = [];
  let count = 0;

  const files = [
    { buffer: makeJpegBuffer(), size: 20, mimetype: 'image/jpeg' },
    { buffer: makePngBuffer(), size: 20, mimetype: 'image/png' },
    { buffer: makeWebpBuffer(), size: 20, mimetype: 'image/webp' },
  ];

  await assert.rejects(
    () =>
      uploadListingImages(files, {
        uploadFn: async () => {
          count += 1;
          if (count === 3) {
            const err = new Error('Cloudinary outage');
            err.statusCode = 502;
            throw err;
          }
          return {
            url: `https://res.cloudinary.com/demo/image/upload/v1/campusmart/products/img-${count}.jpg`,
            publicId: `campusmart/products/img-${count}`,
          };
        },
        destroyFn: async (publicId) => {
          destroyed.push(publicId);
        },
      }),
    /Cloudinary outage/
  );

  assert.deepEqual(destroyed, ['campusmart/products/img-1', 'campusmart/products/img-2']);
});

test('deleteUnreferencedCloudinaryImages skips shared assets and survives failures', async () => {
  const deleted = [];

  const fakeProductModel = {
    find() {
      return {
        select() {
          return {
            async lean() {
              return [{ images: [{ publicId: 'campusmart/products/shared' }] }];
            },
          };
        },
      };
    },
  };

  const result = await deleteUnreferencedCloudinaryImages(
    [
      'campusmart/products/shared',
      'campusmart/products/orphan-1',
      'campusmart/products/fail-1',
      'campusmart/products/orphan-1',
    ],
    {
      excludeProductId: 'prod-1',
      ProductModel: fakeProductModel,
      destroyFn: async (publicId) => {
        if (publicId.endsWith('fail-1')) {
          throw new Error('Network timeout');
        }
        deleted.push(publicId);
      },
    }
  );

  assert.deepEqual(deleted, ['campusmart/products/orphan-1']);
  assert.deepEqual(result.deleted, ['campusmart/products/orphan-1']);
  assert.deepEqual(result.skipped, ['campusmart/products/shared']);
  assert.deepEqual(result.failed, ['campusmart/products/fail-1']);
});

test('deleteUnreferencedCloudinaryImages aborts deletion if DB reference lookup fails', async () => {
  let destroyCalled = false;

  const failingProductModel = {
    find() {
      return {
        select() {
          return {
            async lean() {
              throw new Error('MongoDB lookup timeout');
            },
          };
        },
      };
    },
  };

  const result = await deleteUnreferencedCloudinaryImages(
    ['campusmart/products/item-1', 'campusmart/products/item-2'],
    {
      excludeProductId: 'prod-1',
      ProductModel: failingProductModel,
      destroyFn: async () => {
        destroyCalled = true;
      },
    }
  );

  assert.equal(destroyCalled, false);
  assert.deepEqual(result.deleted, []);
  assert.deepEqual(result.failed, ['campusmart/products/item-1', 'campusmart/products/item-2']);
});
