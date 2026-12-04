import React from 'react';
import {useDispatch, useSelector} from 'application/hooks';
import {finishModalClose, getDialogs, startModalClose} from 'reducers/dialogs';

export default function ModalPortal() {
    const dialogs = useSelector(getDialogs);
    const dispatch = useDispatch();
    const activeCount = dialogs.filter(dialog => !dialog.isClosing).length;

    return (
        <>
            {dialogs.map(({id, component: Dialog, props: dialogProps, isClosing}) => (
                <Dialog
                    key={id}
                    {...dialogProps}
                    isClosing={isClosing}
                    shouldReturnFocusAfterClose={dialogProps.shouldReturnFocusAfterClose ?? (isClosing ? activeCount === 0 : activeCount === 1)}
                    onClose={() => dispatch(startModalClose(id))}
                    onAfterClose={() => {
                        dispatch(finishModalClose(id));
                        dialogProps.onClose?.();
                    }}
                />
            ))}
        </>
    );
}
