import type {ReactNode} from 'react';

import {useBem} from 'application/hooks';
import Icon from 'ui/Icon';

import './LoadingOverlay.scss';

interface ILoadingOverlayProps {
    active: boolean,
    children: ReactNode,
    spinner?: boolean,
    text: string,
}

export default function LoadingOverlay({active, children, spinner, text}: ILoadingOverlayProps) {
    const bem = useBem('LoadingOverlay');

    return (
        <div className={bem.block()}>
            {active && (
                <div
                    className={bem.element('overlay')}
                    role='status'
                >
                    {spinner && (
                        <Icon
                            className={bem.element('spinner')}
                            name='loading_purple'
                        />
                    )}
                    {text}
                </div>
            )}
            {children}
        </div>
    );
}
