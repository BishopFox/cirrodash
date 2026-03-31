/** @type {import('tailwindcss').Config} */
export default {
    content: [
        "./index.html",
        "./src/**/*.{js,ts,jsx,tsx}",
    ],
    theme: {
        fontFamily: {
            'system': ['-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'Oxygen', 'Ubuntu', 'Cantarell', 'Fira Sans', 'Droid Sans', 'Helvetica Neue', 'sans-serif'],
            'mono': ['Monaco', 'Menlo', 'Ubuntu Mono', 'Consolas', 'monospace'],
        },
        extend: {
            colors: {
                'theme-primary': 'var(--theme-primary)',
                'theme-danger': 'var(--theme-danger)',
                'theme-background': 'var(--theme-background)',
                'theme-background-light': 'var(--theme-background-light)',
                'theme-border': 'var(--theme-border)',
                'theme-text': 'var(--theme-text)',
                'theme-text-secondary': 'var(--theme-text-secondary)',
            }
        }
    },
}