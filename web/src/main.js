import '@fontsource-variable/figtree';
import '@fontsource-variable/jost';
import './styles.css';
import './app.js';

if ('serviceWorker' in navigator && import.meta.env.PROD) navigator.serviceWorker.register('./sw.js').catch(() => {});
