// Sends the Contact Form 7 form on the Contact Us page to WordPress's Contact Form 7 API
// (passed through by this site at /wp-json/), and shows WordPress's answer under the form.
document.querySelectorAll('form.wpcf7-form').forEach(function (form) {
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var id = (form.querySelector('input[name="_wpcf7"]') || {}).value;
    var out = form.querySelector('.wpcf7-response-output') || form.appendChild(document.createElement('p'));
    if (!id) { out.textContent = 'Sorry, the form could not be sent.'; return; }
    var btn = form.querySelector('[type="submit"]');
    if (btn) btn.disabled = true;
    out.textContent = 'Sending…';
    fetch('/wp-json/contact-form-7/v1/contact-forms/' + id + '/feedback', { method: 'POST', body: new FormData(form) })
      .then(function (r) { return r.json(); })
      .then(function (j) {
        out.textContent = j.message || 'Thanks, your message was sent.';
        if (j.status === 'mail_sent') form.reset();
      })
      .catch(function () { out.textContent = 'Sorry, the form could not be sent. Please try again.'; })
      .finally(function () { if (btn) btn.disabled = false; });
  });
});
