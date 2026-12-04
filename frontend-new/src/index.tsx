/// <reference types="@steroidsjs/core/index" />

import * as React from 'react';
import {createRoot} from 'react-dom/client';
import Application from './Application';

const pageUrl = new URL(window.location.href);
const apiUrl = new URL(process.env.APP_BACKEND_URL || '/', pageUrl);

if (pageUrl.protocol === 'http:' && apiUrl.protocol === 'https:' && pageUrl.host === apiUrl.host) {
    // Use the HTTPS storage origin before starting the application or reading any saved session.
    pageUrl.protocol = 'https:';
    window.location.replace(pageUrl.href);
} else {
    const root = createRoot(document.getElementById('root'));
    root.render(<Application />);
}
