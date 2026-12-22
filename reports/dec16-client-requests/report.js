const viewer = document.querySelector('#viewer');
const viewerImage = viewer.querySelector('img');
for (const button of document.querySelectorAll('[data-zoom]')) {
  button.addEventListener('click', () => {
    const image = button.querySelector('img');
    if (!image?.complete || image.naturalWidth === 0) return;
    viewerImage.src = button.dataset.zoom;
    viewerImage.alt = image.alt;
    viewer.showModal();
  });
}
viewer.addEventListener('click', event => { if (event.target === viewer) viewer.close(); });

const links = [...document.querySelectorAll('.section-nav a')];
if ('IntersectionObserver' in window) {
  const observer = new IntersectionObserver(entries => {
    for (const entry of entries) {
      if (entry.isIntersecting) {
        for (const link of links) link.classList.toggle('active', link.hash === `#${entry.target.id}`);
      }
    }
  }, { rootMargin: '-14% 0px -70% 0px' });
  for (const link of links) {
    const section = document.querySelector(link.hash);
    if (section) observer.observe(section);
  }
}

for (const image of document.querySelectorAll('.capture img')) {
  image.addEventListener('error', () => {
    const button = image.closest('button');
    if (button) {
      button.disabled = true;
      button.innerHTML = '<span style="display:grid;place-items:center;min-height:280px;padding:2rem;color:#9bb4b1">Live screenshot has not been attached to this report yet.</span>';
    }
  });
}
