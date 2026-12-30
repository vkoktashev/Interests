import type * as React from 'react';

// Nivo, react-rating, react-responsive-carousel and use-query-params still use the global JSX type.
declare global {
    namespace JSX {
        type Element = React.JSX.Element;
    }
}

// react-responsive-carousel still references the pre-React 19 child type.
declare module 'react' {
    type ReactChild = ReactElement | string | number;
}
