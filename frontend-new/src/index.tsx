import {createRoot} from 'react-dom/client';

const pageUrl = new URL(window.location.href);
const apiUrl = new URL(import.meta.env.APP_BACKEND_URL || '/', pageUrl);

if (pageUrl.protocol === 'http:' && apiUrl.protocol === 'https:' && pageUrl.host === apiUrl.host) {
    // Use the HTTPS storage origin before starting the application or reading any saved session.
    pageUrl.protocol = 'https:';
    window.location.replace(pageUrl.href);
} else {
    window.__ = message => message;
    document.documentElement.dataset.theme = 'dark';
    import('./Application').then(({default: Application}) => {
        const root = createRoot(document.getElementById('root'));
        root.render(<Application />);
    });
}
