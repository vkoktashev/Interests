import React, {useId} from 'react';
import ReactModal from 'react-modal';
import {useBem} from 'application/hooks';
import Icon from 'ui/Icon';
import './Modal.scss';

export interface IModalProps {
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
    className, size = 'md', title, children, isClosing, onClose, onAfterClose, closeTimeoutMs = 300,
    shouldCloseOnEsc = true, shouldCloseOnOverlayClick = true, shouldReturnFocusAfterClose = true,
}: IModalProps) {
    const bem = useBem('ModalView');
    const titleId = useId();

    return (
        <ReactModal
            appElement={document.getElementById('root')}
            isOpen={!isClosing}
            closeTimeoutMS={closeTimeoutMs}
            onRequestClose={onClose}
            onAfterClose={onAfterClose}
            shouldCloseOnEsc={shouldCloseOnEsc}
            shouldCloseOnOverlayClick={shouldCloseOnOverlayClick}
            shouldReturnFocusAfterClose={shouldReturnFocusAfterClose}
            bodyOpenClassName='ModalView_body-open'
            aria={title ? {labelledby: titleId} : undefined}
            className={bem(bem.element('body', {size}), className)}
            overlayClassName={{
                base: bem.block('overlay'),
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
                <Icon
                    className={bem.element('close')}
                    name='cross_12x12'
                    onClick={onClose}
                />
            </div>
            <div className={bem.element('content')}>{children}</div>
        </ReactModal>
    );
}
