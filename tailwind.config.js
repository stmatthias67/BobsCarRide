/** @type {import('tailwindcss').Config} */
module.exports = {
    content: ['./index.html', './js/*.js'],
    theme: {
        extend: {
            screens: {
                // Rahmen nur zeigen, wenn wirklich Platz ist (nicht auf Handys im Querformat)
                tablet: { raw: '(min-width: 640px) and (min-height: 600px)' }
            }
        }
    }
};
