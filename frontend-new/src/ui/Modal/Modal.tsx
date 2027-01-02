import React, {useId, useLayoutEffect, useState} from 'react';
import {LuArrowLeft, LuX} from 'react-icons/lu';
import ReactModal from 'react-modal';
import {useBem} from 'application/hooks';
import Icon from 'ui/Icon';
import './Modal.scss';

export interface IModalProps {
    id?: string,
    isOpen?: boolean,
    variant?: 'center' | 'sheet' | 'fullscreen',
    closeLabel?: string,
    className?: string,
    size?: 'sm' | 'md' | 'lg',
    title?: string,
    children?: React.ReactNode,
    isClosing?: boolean,
    onClose?: () => void,
    onAfterClose?: () => void,
    closeTimeoutMs?: number,
    shouldCloseOnEsc?: boolean,
    shouldCloseOnOverlayClick?: boolean,
    shouldReturnFocusAfterClose?: boolean,
}

export default function Modal({
    id, isOpen = true, variant = 'center', closeLabel = 'Закрыть',
    className, size = 'md', title, children, isClosing, onClose, onAfterClose, closeTimeoutMs = 160,
    shouldCloseOnEsc = true, shouldCloseOnOverlayClick = true, shouldReturnFocusAfterClose = true,
}: IModalProps) {
    const bem = useBem('ModalView');
    const titleId = useId();
    const closeDuration = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : closeTimeoutMs;

    const fullscreen = variant === 'fullscreen';
    const [viewportOverlay, setViewportOverlay] = useState<HTMLDivElement | null>(null);

    useLayoutEffect(() => {
        const viewport = window.visualViewport;
        if (!viewportOverlay || !viewport) return;
        // Follow the visible area when the mobile keyboard opens or pans the page.
        const fit = () => {
            viewportOverlay.style.height = `${viewport.height}px`;
            viewportOverlay.style.top = `${viewport.offsetTop}px`;
        };
        fit();
        viewport.addEventListener('resize', fit);
        viewport.addEventListener('scroll', fit);
        return () => {
            viewport.removeEventListener('resize', fit);
            viewport.removeEventListener('scroll', fit);
        };
    }, [viewportOverlay]);

    return (
        <ReactModal
            id={id}
            overlayRef={fullscreen ? setViewportOverlay : undefined}
            appElement={document.getElementById('root')}
            isOpen={isOpen && !isClosing}
            closeTimeoutMS={closeDuration}
            style={{overlay: {'--modal-close-duration': `${closeDuration}ms`} as React.CSSProperties}}
            onRequestClose={onClose}
            onAfterClose={onAfterClose}
            shouldCloseOnEsc={shouldCloseOnEsc}
            shouldCloseOnOverlayClick={shouldCloseOnOverlayClick}
            shouldReturnFocusAfterClose={shouldReturnFocusAfterClose}
            bodyOpenClassName='body-hide-scroll'
            aria={title ? {labelledby: titleId} : undefined}
            className={bem(bem.element('body', {size}), className)}
            overlayClassName={{
                base: bem.block({overlay: true, [variant]: true}),
                afterOpen: bem.block('overlay-after'),
                beforeClose: bem.block('overlay-before'),
            }}
        >
            <div className={bem.element('header')}>
                <span
                    className={bem.element('title')}
                    id={titleId}
                >
                    {title}
                </span>
                {variant === 'center' ? (
                    <Icon className={bem.element('close')} name='cross_12x12' onClick={onClose} />
                ) : (
                    <button type='button' className={bem.element('dismiss')} aria-label={closeLabel} onClick={onClose}>
                        {fullscreen ? <LuArrowLeft /> : <LuX />}
                    </button>
                )}
            </div>
            <div className={bem.element('content')}>{children}</div>
        </ReactModal>
    );
}
