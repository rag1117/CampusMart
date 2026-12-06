import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';

const HERO_PHOTO =
  'https://images.pexels.com/photos/7972324/pexels-photo-7972324.jpeg?auto=compress&cs=tinysrgb&h=650&w=940';

const CATEGORIES = [
  {
    name: 'Books',
    blurb: 'Textbooks, notes, and lab manuals at half price.',
    photo:
      'https://images.pexels.com/photos/5009160/pexels-photo-5009160.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
  },
  {
    name: 'Electronics',
    blurb: 'Laptops, calculators, and dorm-ready gadgets.',
    photo:
      'https://images.pexels.com/photos/4006158/pexels-photo-4006158.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
  },
  {
    name: 'Furniture',
    blurb: 'Desks, chairs, and storage for your hostel room.',
    photo:
      'https://images.pexels.com/photos/11067356/pexels-photo-11067356.jpeg?auto=compress&cs=tinysrgb&h=650&w=940',
  },
];

const STEPS = [
  {
    title: 'Sign up with your UPES email',
    body: 'Create a free account with your name, SAP ID, and student email — every member is a verified UPES student.',
  },
  {
    title: 'List or discover',
    body: 'Post what you no longer need in under two minutes, or browse listings from students across campus.',
  },
  {
    title: 'Meet up and hand over',
    body: 'Use the contact email on any listing to agree a price, then meet somewhere safe on campus to exchange.',
  },
];

const TRUST_STATS = [
  {
    value: 'UPES only',
    label: 'Every account is registered with a student email and SAP ID, so you always know who you are dealing with.',
  },
  {
    value: 'Zero fees',
    label: 'No commissions and no payment gateway — agree the deal directly and pay in person.',
  },
  {
    value: 'On-campus pickup',
    label: 'Sellers and buyers are minutes apart. Meet between lectures instead of waiting on couriers.',
  },
];

export default function Home() {
  const { isLoggedIn } = useAuth();

  return (
    <>
      <section className="hero">
        <div className="container hero-grid">
          <div>
            <p className="eyebrow">The UPES student marketplace</p>
            <h1>
              Great deals, <em>passed between students</em>
            </h1>
            <p className="lead">
              CampusMart is where UPES students buy and sell textbooks, gadgets, and furniture —
              directly, safely, and without paying anyone a commission.
            </p>
            <div className="hero-actions">
              <Link to="/products" className="btn btn-primary">
                Browse listings
              </Link>
              {isLoggedIn ? (
                <Link to="/sell" className="btn btn-secondary">
                  Create a listing
                </Link>
              ) : (
                <Link to="/register" className="btn btn-secondary">
                  Join free
                </Link>
              )}
            </div>
          </div>
          <div className="hero-media">
            <img
              src={HERO_PHOTO}
              alt="Students walking across the UPES campus"
              className="hero-photo"
            />
            <div className="hero-photo-chip">
              <span className="hero-photo-chip-icon" aria-hidden="true">
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                  <path d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" />
                </svg>
              </span>
              <div>
                <strong>Trusted by students</strong>
                <span>Verified UPES accounts only</span>
              </div>
            </div>
          </div>
        </div>
      </section>

      <section className="home-section" aria-labelledby="categories-heading">
        <div className="container">
          <div className="home-section-head">
            <div>
              <h2 id="categories-heading">Popular categories</h2>
              <p>What students are trading this semester.</p>
            </div>
          </div>
          <div className="category-grid">
            {CATEGORIES.map((cat) => (
              <Link
                key={cat.name}
                to={`/products?search=${encodeURIComponent(cat.name)}`}
                className="category-card"
              >
                <img
                  src={cat.photo}
                  alt=""
                  loading="lazy"
                  style={{
                    width: '3.5rem',
                    height: '3.5rem',
                    borderRadius: '12px',
                    objectFit: 'cover',
                    flexShrink: 0,
                  }}
                />
                <div>
                  <h3>{cat.name}</h3>
                  <p>{cat.blurb}</p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="home-section" aria-labelledby="how-heading">
        <div className="container">
          <div className="home-section-head">
            <div>
              <h2 id="how-heading">How CampusMart works</h2>
              <p>From spare textbooks to spare cash in three steps.</p>
            </div>
          </div>
          <div className="how-steps">
            {STEPS.map((step, index) => (
              <article key={step.title} className="how-step">
                <span className="how-step-number" aria-hidden="true">
                  {index + 1}
                </span>
                <h3>{step.title}</h3>
                <p>{step.body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="home-section" aria-label="Why CampusMart is safe">
        <div className="container">
          <div className="trust-band">
            {TRUST_STATS.map((stat) => (
              <div key={stat.value} className="trust-stat">
                <span>{stat.value}</span>
                <p>{stat.label}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      <section className="home-section" aria-labelledby="cta-heading">
        <div className="container">
          <div className="cta-band">
            <div>
              <h2 id="cta-heading">Something gathering dust in your hostel room?</h2>
              <p>Turn it into cash tonight — list it for free in under two minutes.</p>
            </div>
            <div className="cta-band-actions">
              {isLoggedIn ? (
                <Link to="/sell" className="btn btn-on-dark">
                  Create a listing
                </Link>
              ) : (
                <Link to="/register" className="btn btn-on-dark">
                  Join free
                </Link>
              )}
              <Link to="/products" className="btn btn-outline-on-dark">
                Browse first
              </Link>
            </div>
          </div>
        </div>
      </section>
    </>
  );
}
