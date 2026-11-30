import React, { useEffect, useMemo, useRef, useState } from 'react';
import { XANA_CATEGORIES, XANA_TIPS, XanaCategory } from './content/xanaTips';
import './XanaBoard.css';

/** Tablón de Xana: feed de consejos curados a mano (contenido en content/xanaTips.ts). No son datos del sistema. */
const STORAGE_KEY = 'luxius_xana_board';
const ROTATE_MS = 20000;
type Filter = 'all' | 'favs' | XanaCategory;

const loadState = (): { favs: string[]; cat: Filter } => {
    try {
        const raw = JSON.parse(localStorage.getItem(STORAGE_KEY) || '{}');
        return { favs: Array.isArray(raw.favs) ? raw.favs : [], cat: raw.cat || 'all' };
    } catch {
        return { favs: [], cat: 'all' };
    }
};

export const XanaBoard: React.FC = () => {
    const initial = useRef(loadState()).current;
    const [favs, setFavs] = useState<string[]>(initial.favs);
    const [filter, setFilter] = useState<Filter>(initial.cat);
    const [idx, setIdx] = useState(() => Math.floor(Date.now() / 86400000));
    const [fade, setFade] = useState(true);
    const [paused, setPaused] = useState(false);

    useEffect(() => {
        try { localStorage.setItem(STORAGE_KEY, JSON.stringify({ favs, cat: filter })); } catch { /* sin storage */ }
    }, [favs, filter]);

    const toggleFav = (id: string) => setFavs(f => (f.includes(id) ? f.filter(x => x !== id) : [...f, id]));

    /** Consejos del ciclo actual (segun el filtro elegido). */
    const list = useMemo(() => XANA_TIPS.filter(t =>
        filter === 'all' ? true : filter === 'favs' ? favs.includes(t.id) : t.category === filter), [filter, favs]);

    const pos = list.length ? ((idx % list.length) + list.length) % list.length : 0;
    const tip = list[pos];
    const cat = tip ? XANA_CATEGORIES[tip.category] : null;

    const goTo = (next: number) => {
        setFade(false);
        setTimeout(() => { setIdx(next); setFade(true); }, 220);
    };
    const randomTip = () => {
        if (list.length < 2) return;
        let n = Math.floor(Math.random() * list.length);
        if (n === pos) n = (n + 1) % list.length;
        goTo(n);
    };

    useEffect(() => {
        if (paused || list.length < 2) return;
        const t = setInterval(() => goTo(pos + 1), ROTATE_MS);
        return () => clearInterval(t);
    }, [paused, pos, list.length]);

    const chip = (key: Filter, label: string, titleText?: string) => (
        <button
            key={key}
            type="button"
            onClick={() => setFilter(key)}
            title={titleText || label}
            aria-pressed={filter === key}
            className={`xana-board-chip ${filter === key ? 'is-active' : ''}`}
        >
            {label}
        </button>
    );

    return (
        <section aria-label="Tablón de Xana" className="xana-board">
            <header className="xana-board-header">
                <span><span aria-hidden="true">✨</span> TABLÓN DE XANA</span>
                <span className="xana-board-count">
                    {filter === 'all' ? `${XANA_TIPS.length} consejos` : `${list.length} de ${XANA_TIPS.length}`}
                </span>
            </header>

            <div
                className="xana-board-body"
                onMouseEnter={() => setPaused(true)}
                onMouseLeave={() => setPaused(false)}
            >
                {tip && cat ? (
                    <>
                        <div>
                            <div className="xana-board-meta">
                                <div className="xana-board-cat">
                                    <span aria-hidden="true">{cat.icon}</span> {cat.label.toUpperCase()} · {pos + 1}/{list.length}
                                </div>
                                {filter !== 'all' && (
                                    <button
                                        type="button"
                                        onClick={() => setFilter('all')}
                                        title="Quitar filtro y ver los consejos completos"
                                        className="xana-board-clear-btn"
                                    >
                                        Ver todos ({XANA_TIPS.length})
                                    </button>
                                )}
                            </div>
                            <div
                                className="xana-board-tip"
                                style={{ opacity: fade ? 1 : 0, transform: fade ? 'translateY(0)' : 'translateY(-6px)' }}
                            >
                                <div className="xana-board-tip-title">{tip.title}</div>
                                <div className="xana-board-tip-text">{tip.text}</div>
                                {tip.link && (
                                    <a
                                        href={tip.link.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="xana-board-tip-link"
                                    >
                                        <span aria-hidden="true">🔗</span> {tip.link.label}
                                    </a>
                                )}
                            </div>
                        </div>
                        <div className="xana-board-controls">
                            <button type="button" onClick={() => goTo(pos - 1)} title="Anterior" aria-label="Consejo anterior" className="xana-board-btn">◀</button>
                            <button type="button" onClick={randomTip} className="xana-board-btn xana-board-btn-random"><span aria-hidden="true">🎲</span> Otro consejo</button>
                            <button type="button" onClick={() => goTo(pos + 1)} title="Siguiente" aria-label="Consejo siguiente" className="xana-board-btn">▶</button>
                            <button type="button" onClick={() => toggleFav(tip.id)} title="Guardar favorito" aria-label="Guardar favorito" aria-pressed={favs.includes(tip.id)} className="xana-board-btn">{favs.includes(tip.id) ? '⭐' : '☆'}</button>
                        </div>
                    </>
                ) : (
                    <div>
                        <div className="xana-board-empty">
                            {filter === 'favs'
                                ? 'Todavía no guardaste consejos. Tocá ☆ en un consejo para guardarlo como favorito.'
                                : 'No hay consejos en esta categoría.'}
                        </div>
                        {filter !== 'all' && (
                            <button
                                type="button"
                                onClick={() => setFilter('all')}
                                className="xana-board-clear-btn"
                                style={{ marginTop: 8 }}
                            >
                                ⬅️ Volver a ver todos ({XANA_TIPS.length} consejos)
                            </button>
                        )}
                    </div>
                )}
            </div>

            <div className="xana-board-chips">
                {chip('all', `Todo (${XANA_TIPS.length})`, `Ver los ${XANA_TIPS.length} consejos completos`)}
                {chip('favs', `⭐ ${favs.length}`, `Consejos favoritos guardados (${favs.length})`)}
                {(Object.keys(XANA_CATEGORIES) as XanaCategory[]).map(k => {
                    const cInfo = XANA_CATEGORIES[k];
                    const count = XANA_TIPS.filter(t => t.category === k).length;
                    return chip(k, `${cInfo.icon} ${count}`, `${cInfo.icon} ${cInfo.label} (${count} consejos)`);
                })}
            </div>
            <footer className="xana-board-footer">
                <span>Selección curada ({XANA_TIPS.length} consejos en 8 temas)</span>
                {filter !== 'all' && (
                    <span className="xana-board-footer-filter">Filtro: {filter === 'favs' ? 'Favoritos' : XANA_CATEGORIES[filter]?.label}</span>
                )}
            </footer>
        </section>
    );
};
