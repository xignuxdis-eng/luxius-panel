import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuthStore } from '@store/authStore'
import { getUsuarios, initializeData, getMateriales, getOrdenes } from '@data/db'
import { computeStockForecast, canViewStockAlerts } from '@/utils/stockForecast'
import { ARGENTINA_TIME_ZONE, formatArgDate, formatArgTime } from '@/utils/dateTime'
import PerfilModal from '../../pages/Sistema/PerfilModal'
import { ArcadeModal } from '@components/arcade/ArcadeModal'
import './Header.css'

interface HeaderProps {
    title: string
    subtitle?: string
}

export default function Header({ title, subtitle }: HeaderProps) {
    const user = useAuthStore((state) => state.user)
    const navigate = useNavigate()
    const [isProfileOpen, setIsProfileOpen] = useState(false)
    const [isArcadeOpen, setIsArcadeOpen] = useState(false)
    const [isSyncing, setIsSyncing] = useState(false)
    const [stockAlertCount, setStockAlertCount] = useState(0)
    const [now, setNow] = useState<Date>(() => new Date())
    const canViewAlerts = canViewStockAlerts(user?.role)

    useEffect(() => {
        const timer = setInterval(() => {
            setNow(new Date())
        }, 5000)
        return () => clearInterval(timer)
    }, [])

    useEffect(() => {
        if (!canViewAlerts) return
        let active = true
        getOrdenes().then(orders => {
            if (!active) return
            const forecast = computeStockForecast(orders, getMateriales())
            setStockAlertCount(forecast.groupsAtRisk.length)
        }).catch(() => {})
        return () => { active = false }
    }, [canViewAlerts])

    const handleQuickSync = async () => {
        setIsSyncing(true)
        try {
            await initializeData()
            window.location.reload()
        } catch {
            setIsSyncing(false)
        }
    }

    // Get live Avatar from DB if possible
    const dbUser = user ? getUsuarios().find(u => u.id === user.id) : null
    const avatarUrl = dbUser?.avatar || user?.avatar

    const timeString = formatArgTime(now)
    const dateString = formatArgDate(now, {
        timeZone: ARGENTINA_TIME_ZONE,
        weekday: 'short',
        day: 'numeric',
        month: 'short',
        year: 'numeric'
    })

    return (
        <header className="header">
            <div className="header-left">
                <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <h1 className="header-title">{title}</h1>
                    {user?.role === 'visitante' && (
                        <div style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            padding: '3px 10px',
                            backgroundColor: 'rgba(234, 179, 8, 0.15)',
                            border: '1px solid rgba(234, 179, 8, 0.6)',
                            borderRadius: '6px',
                            color: '#fef08a',
                            fontSize: '11px',
                            fontWeight: 'bold',
                            letterSpacing: '0.5px',
                            textTransform: 'uppercase'
                        }} title="Entorno Sandbox Protegido: Los datos son ficticios y ninguna acción afecta la base de datos real.">
                            <span>🧪</span>
                            <span>Demo Sandbox</span>
                        </div>
                    )}
                </div>
                {subtitle && <p className="header-subtitle">{subtitle}</p>}
            </div>

            <div className="header-right">
                {canViewAlerts && (
                    <button
                        type="button"
                        className="header-action-btn header-stock-btn"
                        onClick={() => navigate('/stock')}
                        title={`${stockAlertCount} grupo(s) en riesgo de faltante de stock`}
                    >
                        <span aria-hidden="true">🔔</span>
                        <span>STOCK</span>
                        {stockAlertCount > 0 && (
                            <span className="header-stock-badge">
                                {stockAlertCount}
                            </span>
                        )}
                    </button>
                )}

                <button
                    type="button"
                    className="header-action-btn header-sync-btn"
                    onClick={handleQuickSync}
                    disabled={isSyncing}
                    title="Sincronizar datos de la base de datos y forzar actualización de versión"
                >
                    <span className={`header-sync-icon ${isSyncing ? 'spinning' : ''}`} aria-hidden="true">🔄</span>
                    <span>{isSyncing ? 'SINCRONIZANDO...' : 'SINCRONIZAR'}</span>
                </button>

                {user?.role !== 'cliente' && (
                    <button
                        type="button"
                        className="header-action-btn header-arcade-btn"
                        onClick={() => setIsArcadeOpen(true)}
                        title="Abrir Arcade Center de Minijuegos"
                    >
                        <span aria-hidden="true">🕹️</span>
                        <span>ARCADE</span>
                    </button>
                )}

                <div className="header-datetime">
                    <span className="header-time">{timeString}</span>
                    <span className="header-date">{dateString}</span>
                </div>

                <button
                    type="button"
                    className="header-user"
                    onClick={() => setIsProfileOpen(true)}
                    aria-label="Abrir perfil de usuario"
                    title="Abrir perfil de usuario"
                >
                    <div className="header-avatar">
                        {avatarUrl ? (
                            <img src={avatarUrl} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', borderRadius: 'inherit' }} />
                        ) : null}
                    </div>
                    <span className="header-username">{user?.name || 'Usuario'}</span>
                </button>
            </div>

            <PerfilModal isOpen={isProfileOpen} onClose={() => setIsProfileOpen(false)} />
            {user?.role !== 'cliente' && (
                <ArcadeModal isOpen={isArcadeOpen} onClose={() => setIsArcadeOpen(false)} />
            )}
        </header>
    )
}
