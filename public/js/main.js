/*
    Box — the interaction layer.

    Everything here is a progressive enhancement: with JavaScript off, the nav
    links still work, the featured strip still scrolls and snaps natively, and
    nothing is hidden. The matching transitions live in src/css/site.css.

    setUp(root) owns everything inside <main>: it runs once on load and again
    after every instant navigation, for the swapped-in <main>. The mobile
    menu binds once — it persists across pages.
*/

// Flag the document early so CSS only hides reveal targets when JS will
// actually reveal them. This file loads with defer, before first paint.
document.documentElement.classList.add('js');

// The reveal observer serves the whole visit; the targets an old <main> took
// with it are dropped before the next is observed.
let revealObserver = null;
let revealWatched = [];

mobileMenu();
markCurrentMenuItem();
setUp(document);

// A new page arrived in place: close the menu, re-mark the nav, set up the
// new <main>.
document.addEventListener('instant:navigated', function (event) {
    closeMobileMenu();
    markCurrentMenuItem();
    setUp(event.detail.main);
});

function setUp(root) {
    revealOnScroll(root);
    featuredStrip(root);
}

/*
    The mobile menu: the hamburger toggles .menu-open on <html>, which drops
    the sheet of big type out of the header and locks scrolling. Closing on
    navigation keeps same-page anchors from leaving the sheet hanging open.
*/
function mobileMenu() {
    const button = document.querySelector('[data-mobile-toggle]');
    const panel = document.querySelector('[data-mobile-panel]');

    if (!button || !panel) {
        return;
    }

    button.addEventListener('click', function () {
        const open = document.documentElement.classList.toggle('menu-open');
        button.setAttribute('aria-expanded', open ? 'true' : 'false');
    });

    panel.querySelectorAll('a').forEach(function (link) {
        link.addEventListener('click', closeMobileMenu);
    });
}

function closeMobileMenu() {
    const button = document.querySelector('[data-mobile-toggle]');

    document.documentElement.classList.remove('menu-open');

    if (button) {
        button.setAttribute('aria-expanded', 'false');
    }
}

/*
    Scroll reveals. Elements tagged data-reveal start softened (see site.css)
    and settle into place as they enter the viewport. Each element animates
    once; --reveal-delay staggers siblings. One observer serves the visit;
    the targets an old <main> took with it are dropped before the next is
    observed.
*/
function revealOnScroll(root) {
    const targets = root.querySelectorAll('[data-reveal]');

    if (!('IntersectionObserver' in window)) {
        targets.forEach(function (el) {
            el.classList.add('is-visible');
        });
        return;
    }

    if (!revealObserver) {
        revealObserver = new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
                if (entry.isIntersecting) {
                    entry.target.classList.add('is-visible');
                    revealObserver.unobserve(entry.target);
                }
            });
        }, { rootMargin: '0px 0px -10% 0px', threshold: 0.05 });
    }

    revealWatched = revealWatched.filter(function (el) {
        if (el.isConnected && !el.classList.contains('is-visible')) {
            return true;
        }
        revealObserver.unobserve(el);
        return false;
    });

    targets.forEach(function (el) {
        // Anything already above the fold reveals immediately.
        if (el.getBoundingClientRect().top < window.innerHeight * 0.9) {
            el.classList.add('is-visible');
        } else {
            revealObserver.observe(el);
            revealWatched.push(el);
        }
    });
}

/*
    aria-current tells screen readers which page you're on and stamps the
    active nav link in the accent. Essay pages count for Posts, so reading
    /post/zen-mornings keeps the index lit. Recomputed after every instant
    navigation, so the mark is cleared first.
*/
function markCurrentMenuItem() {
    document.querySelectorAll('#header a[href], [data-mobile-panel] a[href]').forEach(function (link) {
        const path = window.location.pathname;

        link.removeAttribute('aria-current');

        if (link.pathname !== '/' && (path === link.pathname || path.startsWith(link.pathname + '/'))) {
            link.setAttribute('aria-current', 'page');
        } else if (link.pathname === '/' && path === '/') {
            link.setAttribute('aria-current', 'page');
        }

        // The essay pages live under /post/, but the nav item is /posts.
        if (link.pathname === '/posts' && path.startsWith('/post/')) {
            link.setAttribute('aria-current', 'page');
        }
    });
}

/*
    The featured strip. The strip itself is plain CSS scroll-snap — these
    controls just drive it: the square arrows page one slide at a time
    (wrapping at the ends), and the counter reads the scroll position. Every
    handle lives on the strip's own elements, so a swapped-out <main> takes
    them with it.
*/
function featuredStrip(root) {
    const strip = root.querySelector('[data-strip]');

    if (!strip || strip.children.length === 0) {
        return;
    }

    const total = strip.children.length;
    const counter = root.querySelector('[data-strip-count]');
    const prev = root.querySelector('[data-strip-prev]');
    const next = root.querySelector('[data-strip-next]');

    function pad(n) {
        return ('0' + n).slice(-2);
    }

    function slideWidth() {
        return strip.children[0].getBoundingClientRect().width;
    }

    function index() {
        return Math.min(total - 1, Math.round(strip.scrollLeft / slideWidth()));
    }

    function goTo(i) {
        strip.scrollTo({ left: i * slideWidth(), behavior: 'smooth' });
    }

    if (prev) {
        prev.addEventListener('click', function () {
            goTo(index() === 0 ? total - 1 : index() - 1);
        });
    }

    if (next) {
        next.addEventListener('click', function () {
            goTo(index() === total - 1 ? 0 : index() + 1);
        });
    }

    if (counter) {
        let ticking = false;

        strip.addEventListener('scroll', function () {
            if (ticking) {
                return;
            }
            ticking = true;
            requestAnimationFrame(function () {
                counter.textContent = pad(index() + 1) + ' / ' + pad(total);
                ticking = false;
            });
        }, { passive: true });

        counter.textContent = '01 / ' + pad(total);
    }
}
