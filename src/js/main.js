document.addEventListener('DOMContentLoaded', () => {

    // ===== STICKY HEADER =====
    const header = document.getElementById('header');
    let lastScroll = 0;

    window.addEventListener('scroll', () => {
        const currentScroll = window.scrollY;
        if (currentScroll > 100) {
            header.style.boxShadow = '0 2px 20px rgba(0,0,0,0.3)';
        } else {
            header.style.boxShadow = 'none';
        }
        lastScroll = currentScroll;
    });

    // ===== MOBILE MENU =====
    const burgerBtn = document.getElementById('burgerBtn');
    const mainNav = document.getElementById('mainNav');

    burgerBtn.addEventListener('click', () => {
        burgerBtn.classList.toggle('active');
        mainNav.classList.toggle('active');
        document.body.style.overflow = mainNav.classList.contains('active') ? 'hidden' : '';
    });

    // Mobile dropdown toggle
    document.querySelectorAll('.nav__item--dropdown > .nav__link').forEach(link => {
        link.addEventListener('click', (e) => {
            if (window.innerWidth <= 768) {
                e.preventDefault();
                link.parentElement.classList.toggle('open');
            }
        });
    });

    // Close mobile menu on link click
    document.querySelectorAll('.mega-menu__link').forEach(link => {
        link.addEventListener('click', () => {
            if (window.innerWidth <= 768) {
                burgerBtn.classList.remove('active');
                mainNav.classList.remove('active');
                document.body.style.overflow = '';
            }
        });
    });

    // ===== SLIDER: PROJECTS =====
    const projectsTrack = document.querySelector('.projects__track');
    const projectsSlides = document.querySelectorAll('.projects__slide');
    const projectsPrev = document.getElementById('projectsPrev');
    const projectsNext = document.getElementById('projectsNext');
    let projectsIndex = 0;

    function updateProjectsSlider() {
        projectsTrack.style.transform = `translateX(-${projectsIndex * 100}%)`;
    }

    projectsPrev.addEventListener('click', () => {
        projectsIndex = projectsIndex > 0 ? projectsIndex - 1 : projectsSlides.length - 1;
        updateProjectsSlider();
    });

    projectsNext.addEventListener('click', () => {
        projectsIndex = projectsIndex < projectsSlides.length - 1 ? projectsIndex + 1 : 0;
        updateProjectsSlider();
    });

    // ===== SLIDER: REVIEWS =====
    const reviewsTrack = document.querySelector('.reviews__track');
    const reviewsSlides = document.querySelectorAll('.reviews__slide');
    const reviewsPrev = document.getElementById('reviewsPrev');
    const reviewsNext = document.getElementById('reviewsNext');
    const reviewsDots = document.getElementById('reviewsDots');
    let reviewsIndex = 0;

    // Create dots
    reviewsSlides.forEach((_, i) => {
        const dot = document.createElement('button');
        dot.classList.add('reviews__dot');
        if (i === 0) dot.classList.add('active');
        dot.addEventListener('click', () => {
            reviewsIndex = i;
            updateReviewsSlider();
        });
        reviewsDots.appendChild(dot);
    });

    function updateReviewsSlider() {
        reviewsTrack.style.transform = `translateX(-${reviewsIndex * 100}%)`;
        document.querySelectorAll('.reviews__dot').forEach((dot, i) => {
            dot.classList.toggle('active', i === reviewsIndex);
        });
    }

    reviewsPrev.addEventListener('click', () => {
        reviewsIndex = reviewsIndex > 0 ? reviewsIndex - 1 : reviewsSlides.length - 1;
        updateReviewsSlider();
    });

    reviewsNext.addEventListener('click', () => {
        reviewsIndex = reviewsIndex < reviewsSlides.length - 1 ? reviewsIndex + 1 : 0;
        updateReviewsSlider();
    });

    // ===== FORMS =====
    const modal = document.getElementById('successModal');
    const modalClose = document.getElementById('modalClose');

    function showModal() {
        modal.classList.add('active');
    }

    function hideModal() {
        modal.classList.remove('active');
    }

    modalClose.addEventListener('click', hideModal);
    modal.addEventListener('click', (e) => {
        if (e.target === modal) hideModal();
    });

    document.querySelectorAll('.form').forEach(form => {
        form.addEventListener('submit', (e) => {
            e.preventDefault();

            const phone = form.querySelector('input[name="phone"]');
            if (phone && phone.value) {
                const cleaned = phone.value.replace(/\D/g, '');
                if (cleaned.length < 10) {
                    phone.style.borderColor = '#ff4444';
                    phone.focus();
                    return;
                }
            }

            showModal();
            form.reset();
        });
    });

    // Reset border on input
    document.querySelectorAll('.form__input').forEach(input => {
        input.addEventListener('input', () => {
            input.style.borderColor = '';
        });
    });

    // ===== COOKIE BANNER =====
    const cookieBanner = document.getElementById('cookieBanner');
    const cookieAccept = document.getElementById('cookieAccept');

    if (localStorage.getItem('cookieAccepted')) {
        cookieBanner.classList.add('hidden');
    }

    cookieAccept.addEventListener('click', () => {
        cookieBanner.classList.add('hidden');
        localStorage.setItem('cookieAccepted', 'true');
    });

    // ===== SCROLL TO TOP =====
    const scrollTopBtn = document.getElementById('scrollTop');

    window.addEventListener('scroll', () => {
        if (window.scrollY > 600) {
            scrollTopBtn.classList.add('visible');
        } else {
            scrollTopBtn.classList.remove('visible');
        }
    });

    scrollTopBtn.addEventListener('click', () => {
        window.scrollTo({ top: 0, behavior: 'smooth' });
    });

    // ===== KEYBOARD: ESC to close modal =====
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            hideModal();
        }
    });

});
