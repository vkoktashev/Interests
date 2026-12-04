import {useCallback, useEffect, useRef} from 'react';
import {useBlocker, useBeforeUnload} from 'react-router';

const MESSAGE = 'Есть несохранённые изменения. Если уйти со страницы, они будут потеряны. Уйти без сохранения?';
export const STATUS_RESET_MESSAGE = 'Есть несохранённые изменения. Если сменить статус, они будут потеряны. Продолжить?';
const guards = new Set<{current: boolean,}>();

function hasChanges() {
    return Array.from(guards).some(guard => guard.current);
}

export function useNavigationGuard() {
    const blocker = useBlocker(hasChanges);
    useEffect(() => {
        if (blocker.state === 'blocked') {
            if (window.confirm(MESSAGE)) {
                blocker.proceed();
            } else {
                blocker.reset();
            }
        }
    }, [blocker]);

    useBeforeUnload(useCallback(event => {
        if (hasChanges()) {
            event.preventDefault();
            event.returnValue = '';
        }
    }, []));
}

export default function useUnsavedChanges(isDirty: boolean) {
    const dirty = useRef(isDirty);
    dirty.current = isDirty;

    useEffect(() => {
        guards.add(dirty);
        return () => { guards.delete(dirty); };
    }, []);

    return useCallback(() => { dirty.current = false; }, []);
}
