import assert from 'node:assert/strict';
import { once } from 'node:events';
import express from 'express';
import test from 'node:test';
import { createProductsRouter } from './products.js';
import { errorHandler } from '../middleware/errorHandler.js';
import { handleProductImagesUpload } from '../middleware/upload.js';
import {
  deleteUnreferencedCloudinaryImages,
  uploadListingImages,
} from '../utils/cloudinary.js';
import { makeJpegBuffer, makePngBuffer, makeWebpBuffer } from '../utils/imageUpload.test.js';

function createInMemoryProductStore() {
  let seq = 1;
  const records = new Map();

  function makeDoc(raw) {
    const doc = {
      ...raw,
      images: (raw.images || []).map((img) => ({ ...img })),
      async populate() {
        return doc;
      },
      async save() {
        records.set(doc._id, doc);
        return doc;
      },
      async deleteOne() {
        records.delete(doc._id);
      },
    };
    return doc;
  }

  return {
    records,
    async distinct() {
      return [...new Set([...records.values()].filter((p) => p.isActive).map((p) => p.category))];
    },
    find(filter = {}) {
      const matched = [...records.values()].filter((item) => {
        if (filter.isActive !== undefined && item.isActive !== filter.isActive) return false;
        if (filter.seller && item.seller !== filter.seller) return false;
        if (filter['images.publicId']?.$in) {
          const wanted = new Set(filter['images.publicId'].$in);
          const hasMatch = (item.images || []).some((img) => wanted.has(img.publicId));
          if (!hasMatch) return false;
        }
        if (filter._id?.$ne && item._id === filter._id.$ne) return false;
        return true;
      });
      return {
        populate() {
          return this;
        },
        sort() {
          return this;
        },
        limit() {
          return Promise.resolve(matched);
        },
        select() {
          return {
            async lean() {
              return matched;
            },
          };
        },
      };
    },
    findById(id) {
      const doc = records.get(id) || null;
      return {
        async populate() {
          return doc;
        },
        then(resolve, reject) {
          return Promise.resolve(doc).then(resolve, reject);
        },
      };
    },
    async create(data) {
      if (data.title === '__FORCE_DB_ERROR__') {
        throw new Error('Simulated DB error');
      }
      const _id = `prod-${seq++}`;
      const doc = makeDoc({
        _id,
        isActive: true,
        ...data,
        createdAt: new Date().toISOString(),
      });
      records.set(_id, doc);
      return doc;
    },
  };
}

async function startTestServer() {
  const ProductModel = createInMemoryProductStore();
  let uploadCounter = 0;
  const destroyedIds = [];
  let shouldFailUploadOnCall = 0;

  const uploadImagesFn = (files, opts = {}) =>
    uploadListingImages(files, {
      ...opts,
      uploadFn: async () => {
        uploadCounter += 1;
        if (shouldFailUploadOnCall && uploadCounter === shouldFailUploadOnCall) {
          const err = new Error('Simulated Cloudinary upload failure');
          err.statusCode = 502;
          throw err;
        }
        return {
          url: `https://res.cloudinary.com/demo/image/upload/v1/campusmart/products/item-${uploadCounter}.jpg`,
          publicId: `campusmart/products/item-${uploadCounter}`,
        };
      },
      destroyFn: async (publicId) => {
        destroyedIds.push(publicId);
      },
    });

  const deleteImagesFn = (publicIds, opts = {}) =>
    deleteUnreferencedCloudinaryImages(publicIds, {
      ...opts,
      ProductModel,
      destroyFn: async (publicId) => {
        destroyedIds.push(publicId);
      },
    });

  const authMiddleware = (req, res, next) => {
    const header = req.headers.authorization || '';
    if (!header.startsWith('Bearer ')) {
      return res.status(401).json({ message: 'Login required' });
    }
    const token = header.slice(7);
    if (token === 'owner-token') {
      req.user = { _id: 'user-owner', email: 'owner.16341@stu.upes.ac.in' };
      return next();
    }
    if (token === 'other-token') {
      req.user = { _id: 'user-other', email: 'other.23456@stu.upes.ac.in' };
      return next();
    }
    return res.status(401).json({ message: 'Invalid token' });
  };

  const app = express();
  app.use(express.json());
  app.use(
    '/api/products',
    createProductsRouter({
      ProductModel,
      authMiddleware,
      uploadMiddleware: handleProductImagesUpload,
      uploadImagesFn,
      deleteImagesFn,
    })
  );
  app.use(errorHandler);

  const server = app.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const address = server.address();
  const baseUrl = `http://127.0.0.1:${address.port}/api/products`;

  return {
    baseUrl,
    ProductModel,
    destroyedIds,
    setFailOnUploadCall(n) {
      shouldFailUploadOnCall = n;
    },
    close: () => new Promise((resolve) => server.close(resolve)),
  };
}

test('products API supports multi-image create, guest browse, edit add/remove, ownership, and cleanup', async () => {
  const ctx = await startTestServer();
  try {
    // Seed a listing with no images
    await ctx.ProductModel.create({
      title: 'Seeded Desk Lamp',
      description: 'Listing with empty images array',
      price: 400,
      category: 'Furniture',
      condition: 'Good',
      images: [],
      seller: 'user-owner',
      contactEmail: 'owner.16341@stu.upes.ac.in',
    });

    // Guest browse succeeds without auth
    const guestList = await fetch(ctx.baseUrl);
    assert.equal(guestList.status, 200);
    const guestListData = await guestList.json();
    assert.equal(guestListData.products.length, 1);
    assert.deepEqual(guestListData.products[0].images, []);

    // Unauthenticated create fails with 401
    const unauthCreate = await fetch(ctx.baseUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ title: 'Book', description: 'Desc', price: 100, category: 'Books' }),
    });
    assert.equal(unauthCreate.status, 401);

    // Create listing with 2 valid images; ignore client-supplied seller or images
    const createForm = new FormData();
    createForm.append('title', 'DSA Textbook');
    createForm.append('description', 'Clean condition');
    createForm.append('price', '350');
    createForm.append('category', 'Books');
    createForm.append('condition', 'Like New');
    createForm.append('seller', 'user-other');
    createForm.append('images', new Blob([makePngBuffer()], { type: 'image/png' }), 'photo1.png');
    createForm.append('images', new Blob([makeJpegBuffer()], { type: 'image/jpeg' }), 'photo2.jpg');

    const createdRes = await fetch(ctx.baseUrl, {
      method: 'POST',
      headers: { Authorization: 'Bearer owner-token' },
      body: createForm,
    });
    assert.equal(createdRes.status, 201);
    const createdData = await createdRes.json();
    const product = createdData.product;
    assert.equal(product.images.length, 2);
    assert.equal(product.images[0].publicId, 'campusmart/products/item-1');
    assert.equal(product.images[1].publicId, 'campusmart/products/item-2');
    assert.equal(product.seller, 'user-owner');

    // Reject invalid prices (NaN, Infinity, negative), invalid contactEmail, and invalid isActive
    for (const badPrice of ['NaN', 'Infinity', '-Infinity', '-10', 'not-a-number']) {
      const badPriceRes = await fetch(ctx.baseUrl, {
        method: 'POST',
        headers: {
          Authorization: 'Bearer owner-token',
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          title: 'Bad Price Item',
          description: 'Desc',
          price: badPrice,
          category: 'Books',
        }),
      });
      assert.equal(badPriceRes.status, 400, `Expected 400 for price=${badPrice}`);
    }

    const badEmailRes = await fetch(ctx.baseUrl, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer owner-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        title: 'Bad Email Item',
        description: 'Desc',
        price: 100,
        category: 'Books',
        contactEmail: 'not-an-email',
      }),
    });
    assert.equal(badEmailRes.status, 400);

    const badBoolRes = await fetch(`${ctx.baseUrl}/${product._id}`, {
      method: 'PUT',
      headers: {
        Authorization: 'Bearer owner-token',
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({ isActive: 'not-a-boolean' }),
    });
    assert.equal(badBoolRes.status, 400);

    // Guest detail view returns all images
    const guestDetail = await fetch(`${ctx.baseUrl}/${product._id}`);
    assert.equal(guestDetail.status, 200);
    const guestDetailData = await guestDetail.json();
    assert.equal(guestDetailData.product.images.length, 2);

    // Reject more than 5 images
    const tooManyForm = new FormData();
    tooManyForm.append('title', 'Too Many');
    tooManyForm.append('description', 'Desc');
    tooManyForm.append('price', '100');
    tooManyForm.append('category', 'Books');
    for (let i = 0; i < 6; i += 1) {
      tooManyForm.append('images', new Blob([makePngBuffer()], { type: 'image/png' }), `p${i}.png`);
    }
    const tooManyRes = await fetch(ctx.baseUrl, {
      method: 'POST',
      headers: { Authorization: 'Bearer owner-token' },
      body: tooManyForm,
    });
    assert.equal(tooManyRes.status, 400);

    // Reject spoofed MIME with non-image content
    const spoofedForm = new FormData();
    spoofedForm.append('title', 'Spoofed');
    spoofedForm.append('description', 'Desc');
    spoofedForm.append('price', '100');
    spoofedForm.append('category', 'Books');
    spoofedForm.append(
      'images',
      new Blob([Buffer.from('<html>evil</html>')], { type: 'image/jpeg' }),
      'fake.jpg'
    );
    const spoofedRes = await fetch(ctx.baseUrl, {
      method: 'POST',
      headers: { Authorization: 'Bearer owner-token' },
      body: spoofedForm,
    });
    assert.equal(spoofedRes.status, 400);

    // Unauthorized edit fails with 403 and does not upload or delete images
    const forbiddenForm = new FormData();
    forbiddenForm.append('title', 'Hijacked');
    forbiddenForm.append('removePublicIds', JSON.stringify(['campusmart/products/item-1']));
    forbiddenForm.append('images', new Blob([makeWebpBuffer()], { type: 'image/webp' }), 'hijack.webp');
    const forbiddenRes = await fetch(`${ctx.baseUrl}/${product._id}`, {
      method: 'PUT',
      headers: { Authorization: 'Bearer other-token' },
      body: forbiddenForm,
    });
    assert.equal(forbiddenRes.status, 403);
    assert.equal(ctx.destroyedIds.length, 0);

    // Owner edits listing: removes first image, adds 2 new images (total = 3)
    const editForm = new FormData();
    editForm.append('title', 'DSA Textbook Updated');
    editForm.append('removePublicIds', JSON.stringify(['campusmart/products/item-1']));
    editForm.append('images', new Blob([makeWebpBuffer()], { type: 'image/webp' }), 'photo3.webp');
    editForm.append('images', new Blob([makePngBuffer()], { type: 'image/png' }), 'photo4.png');
    const editRes = await fetch(`${ctx.baseUrl}/${product._id}`, {
      method: 'PUT',
      headers: { Authorization: 'Bearer owner-token' },
      body: editForm,
    });
    assert.equal(editRes.status, 200);
    const editData = await editRes.json();
    assert.equal(editData.product.title, 'DSA Textbook Updated');
    assert.equal(editData.product.images.length, 3);
    assert.equal(editData.product.images[0].publicId, 'campusmart/products/item-2');
    assert.deepEqual(ctx.destroyedIds, ['campusmart/products/item-1']);

    // Exceeding 5 images during edit (3 existing + 3 new) fails with 400
    const editTooMany = new FormData();
    for (let i = 0; i < 3; i += 1) {
      editTooMany.append('images', new Blob([makePngBuffer()], { type: 'image/png' }), `extra${i}.png`);
    }
    const editTooManyRes = await fetch(`${ctx.baseUrl}/${product._id}`, {
      method: 'PUT',
      headers: { Authorization: 'Bearer owner-token' },
      body: editTooMany,
    });
    assert.equal(editTooManyRes.status, 400);

    // If DB save fails on create after uploading, uploaded Cloudinary assets are cleaned up
    const beforeRollbackCount = ctx.destroyedIds.length;
    const dbFailForm = new FormData();
    dbFailForm.append('title', '__FORCE_DB_ERROR__');
    dbFailForm.append('description', 'Should rollback');
    dbFailForm.append('price', '50');
    dbFailForm.append('category', 'Books');
    dbFailForm.append('images', new Blob([makePngBuffer()], { type: 'image/png' }), 'rollback.png');
    const dbFailRes = await fetch(ctx.baseUrl, {
      method: 'POST',
      headers: { Authorization: 'Bearer owner-token' },
      body: dbFailForm,
    });
    assert.equal(dbFailRes.status, 500);
    assert.equal(ctx.destroyedIds.length, beforeRollbackCount + 1);

    // Delete listing cleans up remaining 3 Cloudinary assets
    const unauthDel = await fetch(`${ctx.baseUrl}/${product._id}`, { method: 'DELETE' });
    assert.equal(unauthDel.status, 401);

    const otherDel = await fetch(`${ctx.baseUrl}/${product._id}`, {
      method: 'DELETE',
      headers: { Authorization: 'Bearer other-token' },
    });
    assert.equal(otherDel.status, 403);

    const ownerDel = await fetch(`${ctx.baseUrl}/${product._id}`, {
      method: 'DELETE',
      headers: { Authorization: 'Bearer owner-token' },
    });
    assert.equal(ownerDel.status, 200);
    assert.ok(ctx.destroyedIds.includes('campusmart/products/item-2'));
    assert.ok(ctx.destroyedIds.includes('campusmart/products/item-3'));
    assert.ok(ctx.destroyedIds.includes('campusmart/products/item-4'));
  } finally {
    await ctx.close();
  }
});
