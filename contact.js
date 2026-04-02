// js/contact.js - simple client-side validation (no server)

document.addEventListener("DOMContentLoaded", () => {
  const form = document.getElementById("contactForm");
  const note = document.getElementById("formNote");

  if (!form) return;

  form.addEventListener("submit", (e) => {
    e.preventDefault();

    const name = form.name.value.trim();
    const email = form.email.value.trim();
    const topic = form.topic.value.trim();
    const message = form.message.value.trim();

    if (!name || !email || !topic || !message) {
      if (note) note.textContent = "Please fill in all fields.";
      return;
    }

    // Very simple email check
    if (!email.includes("@") || !email.includes(".")) {
      if (note) note.textContent = "Please enter a valid email address.";
      return;
    }

    if (message.length < 10) {
      if (note) note.textContent = "Message is too short (write at least 10 characters).";
      return;
    }

    // Since there is no backend, we just show a success message
    if (note) note.textContent = "Message saved locally (demo). In a real system, it would be sent to support.";

    form.reset();
  });
});