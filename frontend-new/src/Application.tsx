import React from 'react';
import {Provider} from 'react-redux';
import {createBrowserRouter} from 'react-router';
import {RouterProvider} from 'react-router/dom';

import 'style/index.scss';
import {createServices, ServicesContext} from 'application/services';
import Layout from 'shared/Layout';
import routes from 'routes';

const services = createServices();
const router = createBrowserRouter([{
    Component: Layout,
    children: routes,
}]);

export default function Application() {
    return (
        <ServicesContext.Provider value={services}>
            <Provider store={services.store}>
                <RouterProvider router={router} />
            </Provider>
        </ServicesContext.Provider>
    );
}
