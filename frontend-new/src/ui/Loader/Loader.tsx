import React from 'react';
import {useBem} from 'application/hooks';
import Icon from 'ui/Icon';
import './Loader.scss';

export default function Loader() {
    const bem = useBem('LoaderView');
    return (
        <div
            className={bem.block()}
            role='status'
            aria-label={__('Загрузка')}
        >
            <Icon
                className={bem.element('icon')}
                name='loading_purple'
            />
        </div>
    );
}
