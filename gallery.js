(function() {
    var CONFIG = {
        autoplaySpeed: 5000,
        maxThumbnails: 5,
        pauseOnHover: true
    };
    
    function ImageGallery(container) {
        this.container = container;
        this.galleryTag = container.getAttribute('data-gallery');
        this.images = [];
        this.currentIndex = 0;
        this.autoplayTimer = null;
        this.isLightboxOpen = false;
        
        if (!this.galleryTag) {
            console.error('data-gallery Attribut fehlt!');
            return;
        }
        
        console.log('Initialisiere Galerie mit Tag: [' + this.galleryTag + ']');
        this.init();
    }
    
    ImageGallery.prototype.init = function() {
        var self = this;
        this.loadImages().then(function() {
            if (self.images.length > 0) {
                self.render();
                self.attachEvents();
                self.startAutoplay();
            }
        });
    };
    
    ImageGallery.prototype.loadImages = function() {
        var self = this;
        var marker = '[' + this.galleryTag + ']';
        
        console.log('Lade Bilder mit Marker: ' + marker);
        
        return fetch('/wp-json/wp/v2/media?per_page=100')
            .then(function(response) {
                if (!response.ok) throw new Error('API Fehler');
                return response.json();
            })
            .then(function(allMedia) {
                console.log('API: ' + allMedia.length + ' Medien geladen');
                
                var filtered = [];
                for (var i = 0; i < allMedia.length; i++) {
                    var media = allMedia[i];
                    if (media.alt_text && media.alt_text.indexOf(marker) !== -1) {
                        filtered.push({
                            url: media.source_url,
                            thumb: media.media_details && media.media_details.sizes && media.media_details.sizes.thumbnail 
                                ? media.media_details.sizes.thumbnail.source_url 
                                : media.source_url,
                            alt: media.alt_text.replace(marker, '').trim() || 'Bild'
                        });
                    }
                }
                
                self.images = filtered;
                console.log('Gefunden: ' + filtered.length + ' Bilder für Galerie');
                return filtered;
            })
            .catch(function(error) {
                console.error('Fehler beim Laden:', error);
                return [];
            });
    };
    
    ImageGallery.prototype.render = function() {
        var bgTitle = this.container.getAttribute('data-title') || '';
        
        var html = '<div class="image-gallery-wrapper">';
        
        if (bgTitle) {
            html += '<div class="gallery-bg-title">' + bgTitle + '</div>';
        }
        
        html += '<div class="gallery-main">';
        html += '<div class="gallery-slides">';
        
        for (var i = 0; i < this.images.length; i++) {
            html += '<div class="gallery-slide' + (i === 0 ? ' active' : '') + '" data-index="' + i + '">';
            html += '<img src="' + this.images[i].url + '" alt="' + this.images[i].alt + '">';
            html += '</div>';
        }
        
        html += '</div>';
        html += '<button class="gallery-nav gallery-nav-prev" aria-label="Vorheriges Bild">&#8249;</button>';
        html += '<button class="gallery-nav gallery-nav-next" aria-label="Nächstes Bild">&#8250;</button>';
        html += '</div>';
        
        html += '<div class="gallery-thumbnails">';
        var thumbCount = Math.min(this.images.length, CONFIG.maxThumbnails);
        for (var i = 0; i < thumbCount; i++) {
            html += '<div class="gallery-thumbnail' + (i === 0 ? ' active' : '') + '" data-index="' + i + '">';
            html += '<img src="' + this.images[i].thumb + '" alt="' + this.images[i].alt + '">';
            html += '</div>';
        }
        html += '</div>';
        
        html += '</div>';
        
        html += '<div class="gallery-lightbox">';
        html += '<button class="gallery-lightbox-close" aria-label="Schließen">&times;</button>';
        html += '<button class="gallery-nav gallery-nav-prev" aria-label="Vorheriges Bild">&#8249;</button>';
        html += '<div class="gallery-lightbox-content">';
        html += '<img src="" alt="">';
        html += '</div>';
        html += '<button class="gallery-nav gallery-nav-next" aria-label="Nächstes Bild">&#8250;</button>';
        html += '</div>';
        
        this.container.innerHTML = html;
    };
    
    ImageGallery.prototype.attachEvents = function() {
        var self = this;
        
        var prevBtn = this.container.querySelector('.gallery-main .gallery-nav-prev');
        var nextBtn = this.container.querySelector('.gallery-main .gallery-nav-next');
        
        if (prevBtn) {
            prevBtn.addEventListener('click', function() {
                self.prevSlide();
            });
        }
        
        if (nextBtn) {
            nextBtn.addEventListener('click', function() {
                self.nextSlide();
            });
        }
        
        var thumbnails = this.container.querySelectorAll('.gallery-thumbnail');
        for (var i = 0; i < thumbnails.length; i++) {
            thumbnails[i].addEventListener('click', function() {
                var index = parseInt(this.getAttribute('data-index'));
                self.goToSlide(index);
            });
        }
        
        var slides = this.container.querySelectorAll('.gallery-slide img');
        for (var i = 0; i < slides.length; i++) {
            slides[i].addEventListener('click', function() {
                var slide = this.closest('.gallery-slide');
                var index = parseInt(slide.getAttribute('data-index'));
                self.openLightbox(index);
            });
        }
        
        var lightboxClose = this.container.querySelector('.gallery-lightbox-close');
        if (lightboxClose) {
            lightboxClose.addEventListener('click', function() {
                self.closeLightbox();
            });
        }
        
        var lightbox = this.container.querySelector('.gallery-lightbox');
        if (lightbox) {
            lightbox.addEventListener('click', function(e) {
                if (e.target === lightbox) {
                    self.closeLightbox();
                }
            });
            
            var lightboxPrev = lightbox.querySelector('.gallery-nav-prev');
            var lightboxNext = lightbox.querySelector('.gallery-nav-next');
            
            if (lightboxPrev) {
                lightboxPrev.addEventListener('click', function() {
                    self.prevSlide();
                    self.updateLightbox();
                });
            }
            
            if (lightboxNext) {
                lightboxNext.addEventListener('click', function() {
                    self.nextSlide();
                    self.updateLightbox();
                });
            }
        }
        
        document.addEventListener('keydown', function(e) {
            if (!self.isLightboxOpen) return;
            
            if (e.key === 'Escape') {
                self.closeLightbox();
            } else if (e.key === 'ArrowLeft') {
                self.prevSlide();
                self.updateLightbox();
            } else if (e.key === 'ArrowRight') {
                self.nextSlide();
                self.updateLightbox();
            }
        });
        
        if (CONFIG.pauseOnHover) {
            var mainGallery = this.container.querySelector('.gallery-main');
            if (mainGallery) {
                mainGallery.addEventListener('mouseenter', function() {
                    self.stopAutoplay();
                });
                mainGallery.addEventListener('mouseleave', function() {
                    self.startAutoplay();
                });
            }
        }
        
        var startX = 0;
        var mainSlides = this.container.querySelector('.gallery-slides');
        if (mainSlides) {
            mainSlides.addEventListener('touchstart', function(e) {
                startX = e.touches[0].clientX;
            });
            
            mainSlides.addEventListener('touchend', function(e) {
                var endX = e.changedTouches[0].clientX;
                var diff = startX - endX;
                
                if (Math.abs(diff) > 50) {
                    if (diff > 0) {
                        self.nextSlide();
                    } else {
                        self.prevSlide();
                    }
                }
            });
        }
    };
    
    ImageGallery.prototype.goToSlide = function(index) {
        this.currentIndex = index;
        this.updateSlides();
        this.updateThumbnails();
    };
    
    ImageGallery.prototype.nextSlide = function() {
        this.currentIndex = (this.currentIndex + 1) % this.images.length;
        this.updateSlides();
        this.updateThumbnails();
    };
    
    ImageGallery.prototype.prevSlide = function() {
        this.currentIndex = (this.currentIndex - 1 + this.images.length) % this.images.length;
        this.updateSlides();
        this.updateThumbnails();
    };
    
    ImageGallery.prototype.updateSlides = function() {
        var slides = this.container.querySelectorAll('.gallery-slide');
        for (var i = 0; i < slides.length; i++) {
            if (i === this.currentIndex) {
                slides[i].classList.add('active');
            } else {
                slides[i].classList.remove('active');
            }
        }
    };
    
    ImageGallery.prototype.updateThumbnails = function() {
        var thumbnails = this.container.querySelectorAll('.gallery-thumbnail');
        for (var i = 0; i < thumbnails.length; i++) {
            var index = parseInt(thumbnails[i].getAttribute('data-index'));
            if (index === this.currentIndex) {
                thumbnails[i].classList.add('active');
            } else {
                thumbnails[i].classList.remove('active');
            }
        }
    };
    
    ImageGallery.prototype.openLightbox = function(index) {
        this.isLightboxOpen = true;
        this.currentIndex = index;
        var lightbox = this.container.querySelector('.gallery-lightbox');
        if (lightbox) {
            lightbox.classList.add('active');
            this.updateLightbox();
        }
        this.stopAutoplay();
        document.body.style.overflow = 'hidden';
    };
    
    ImageGallery.prototype.closeLightbox = function() {
        this.isLightboxOpen = false;
        var lightbox = this.container.querySelector('.gallery-lightbox');
        if (lightbox) {
            lightbox.classList.remove('active');
        }
        this.startAutoplay();
        document.body.style.overflow = '';
    };
    
    ImageGallery.prototype.updateLightbox = function() {
        var img = this.container.querySelector('.gallery-lightbox-content img');
        if (img && this.images[this.currentIndex]) {
            img.src = this.images[this.currentIndex].url;
            img.alt = this.images[this.currentIndex].alt;
        }
        this.updateSlides();
        this.updateThumbnails();
    };
    
    ImageGallery.prototype.startAutoplay = function() {
        var self = this;
        if (this.autoplayTimer) {
            clearInterval(this.autoplayTimer);
        }
        this.autoplayTimer = setInterval(function() {
            if (!self.isLightboxOpen) {
                self.nextSlide();
            }
        }, CONFIG.autoplaySpeed);
    };
    
    ImageGallery.prototype.stopAutoplay = function() {
        if (this.autoplayTimer) {
            clearInterval(this.autoplayTimer);
            this.autoplayTimer = null;
        }
    };
    
    function initGalleries() {
        var containers = document.querySelectorAll('.image-gallery');
        console.log('Gefundene Galerie-Container: ' + containers.length);
        
        for (var i = 0; i < containers.length; i++) {
            new ImageGallery(containers[i]);
        }
    }
    
    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', initGalleries);
    } else {
        initGalleries();
    }
})();
