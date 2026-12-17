// Stand-ins for the small set of helpers the File build provided, so the same
// pages run on our own server instead of inside the Files viewer.

import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';

type Navigate = (to: string) => void;

const NavContext = createContext<Navigate>(() => {});

export function FileRouter({ children }: { children: React.ReactNode }) {
    return <>{children}</>;
}

export function usePath(): string {
    const [path, setPath] = useState(() => window.location.pathname.replace(/\/+$/, '') || '/');
    useEffect(() => {
        const update = () => setPath(window.location.pathname.replace(/\/+$/, '') || '/');
        window.addEventListener('popstate', update);
        return () => window.removeEventListener('popstate', update);
    }, []);
    return path;
}

export function useNavigate(): Navigate {
    return useContext(NavContext);
}

export function Link({
    to,
    children,
    ...rest
}: { to: string; children: React.ReactNode } & React.AnchorHTMLAttributes<HTMLAnchorElement>) {
    const navigate = useNavigate();
    return (
        <a
            href={to}
            onClick={(event) => {
                if (event.metaKey || event.ctrlKey || event.shiftKey || event.button !== 0) return;
                event.preventDefault();
                navigate(to);
            }}
            {...rest}
        >
            {children}
        </a>
    );
}

export function Route(_props: { path: string; element: React.ReactNode }) {
    return null;
}

export function Routes({ children }: { children: React.ReactNode }) {
    const path = usePath();
    const list = React.Children.toArray(children).filter(Boolean) as React.ReactElement<{
        path: string;
        element: React.ReactNode;
    }>[];
    const hit = list.find((child) => child.props.path === path) || list.find((child) => child.props.path === '/');
    return <>{hit ? hit.props.element : null}</>;
}

export function FileCard({
    children,
    dir,
}: {
    children: React.ReactNode;
    lang?: string;
    dir?: 'rtl' | 'ltr';
}) {
    return (
        <div className="file-card" dir={dir}>
            {children}
        </div>
    );
}

export function useLocalState<T>(key: string, initial: T) {
    const [value, setValue] = useState<T>(() => {
        try {
            const raw = window.localStorage.getItem(key);
            return raw === null ? initial : (JSON.parse(raw) as T);
        } catch {
            return initial;
        }
    });
    const set = useCallback(
        (next: T) => {
            setValue(next);
            try {
                window.localStorage.setItem(key, JSON.stringify(next));
            } catch {
                /* ignore */
            }
        },
        [key],
    );
    return useMemo(() => [value, set, { ready: true, message: '' }] as const, [value, set]);
}

export function NavProvider({ children }: { children: React.ReactNode }) {
    const navigate = useCallback((to: string) => {
        window.history.pushState({}, '', to);
        window.dispatchEvent(new PopStateEvent('popstate'));
        window.scrollTo(0, 0);
    }, []);
    return <NavContext.Provider value={navigate}>{children}</NavContext.Provider>;
}
