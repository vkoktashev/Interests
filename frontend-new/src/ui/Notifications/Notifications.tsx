import {LuCheck, LuCircleAlert, LuInfo, LuTriangleAlert, LuX} from 'react-icons/lu';
import {Toaster} from 'sonner';

import {useBem} from 'application/hooks';
import {useTheme} from 'application/theme';
import useMobileNavigation from 'shared/app/useMobileNavigation';

import './notifications.scss';

const mobileOffset = {
    top: 'calc(12px + env(safe-area-inset-top))',
    bottom: 'calc(74px + env(safe-area-inset-bottom))',
    left: 12,
    right: 12,
};

export default function Notifications() {
    const bem = useBem('notifications');
    const mobile = useMobileNavigation();
    const theme = useTheme();

    return (
        <Toaster
            theme={theme}
            className={bem.block()}
            containerAriaLabel='Уведомления'
            position='top-right'
            visibleToasts={3}
            expand
            gap={8}
            offset={mobile ? mobileOffset : {top: 80, right: 16, bottom: 16, left: 16}}
            mobileOffset={mobileOffset}
            closeButton
            icons={{
                success: <LuCheck aria-hidden strokeWidth={2.6} />,
                info: <LuInfo aria-hidden />,
                warning: <LuTriangleAlert aria-hidden />,
                error: <LuCircleAlert aria-hidden />,
                close: <LuX aria-hidden />,
            }}
            toastOptions={{
                unstyled: true,
                closeButtonAriaLabel: 'Закрыть уведомление',
                classNames: {
                    toast: bem.element('toast'),
                    icon: bem.element('icon'),
                    content: bem.element('content'),
                    title: bem.element('message'),
                    closeButton: bem.element('close'),
                },
            }}
        />
    );
}
