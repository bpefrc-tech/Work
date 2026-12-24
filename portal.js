// Portal landing page: IBL and BLE navigation.
document.querySelectorAll('.service-card').forEach((card) => {
  card.addEventListener('click', () => {
    document.querySelectorAll('.service-card').forEach((item) => item.classList.remove('is-selected'));
    card.classList.add('is-selected');
  });
});
