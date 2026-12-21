Static portfolio (plain HTML, CSS, JS) - no build step, no dependencies.
Open index.html in a browser, or upload the whole folder to any host.

index.html          homepage
work/*.html         one case-study page per project
css/styles.css      ALL styling, in plain CSS (no inline styles, no <style> tags).
                    Colours are the two blocks at the top (:root and .dark).
js/theme.js         sets saved theme before first paint
js/main.js          theme switch, menu, filters, fade-in, lightbox, contact form
fonts/              Manrope (local)

To use a real image, replace an inline <svg> artwork block with:
<img src="images/file.jpg" alt="..." loading="lazy" class="visual visual--img ratio-4-3">
Placeholders to replace: name "Alex Morgan", hello@alexmorgan.design, social links,
https://alexmorgan.design (canonical/OG URLs), project copy.
The contact form opens the visitor's email app (mailto). Use Formspree/Netlify Forms for real delivery.
