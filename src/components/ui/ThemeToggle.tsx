import { useState, useEffect } from 'react'
import { useAuthStore } from '@store/authStore'

export default function ThemeToggle() {
    const user = useAuthStore((s) => s.user)
    const isClient = user?.role === 'cliente'

    const [theme, setTheme] = useState(() => {
        const saved = localStorage.getItem('theme') || 'light'
        return isClient && saved === 'pixel' ? 'dark' : saved
    })

    useEffect(() => {
        if (isClient && theme === 'pixel') {
            setTheme('dark')
            return
        }

        document.documentElement.setAttribute('data-theme', theme)
        localStorage.setItem('theme', theme)

        if (theme === 'light') {
            document.body.classList.add('light-theme')
            document.body.classList.remove('pixel-theme')
        } else if (theme === 'pixel') {
            document.body.classList.add('pixel-theme')
            document.body.classList.remove('light-theme')
            // Dynamically load pixel fonts if not already loaded (Opción 3: GBA Crisp Bitmap)
            if (!document.querySelector('link[href*="Handjet"]')) {
                const link = document.createElement('link')
                link.rel = 'stylesheet'
                link.href = 'https://fonts.googleapis.com/css2?family=Handjet:wght@400;500;600;700&family=IBM+Plex+Mono:wght@400;500;600;700&family=Silkscreen:wght@400;700&display=swap'
                document.head.appendChild(link)
            }
        } else {
            document.body.classList.remove('light-theme', 'pixel-theme')
        }
    }, [theme, isClient])

    const toggleTheme = () => {
        setTheme(prev => {
            if (isClient) {
                return prev === 'dark' ? 'light' : 'dark'
            }
            if (prev === 'pixel') return 'dark'
            if (prev === 'dark') return 'light'
            return 'pixel'
        })
    }

    const getThemeIcon = () => {
        if (theme === 'pixel') return '👾 16-BIT'
        if (theme === 'dark') return '🌙 DARK'
        return '🌞 LIGHT'
    }

    return (
        <button
            onClick={toggleTheme}
            className="theme-toggle pixel-btn"
            title={`Tema actual: ${theme}. Click para cambiar.`}
            aria-label="Alternar tema de interfaz"
            style={{
                fontSize: '11px',
                padding: '4px 8px',
                minWidth: '78px',
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '4px',
                border: '2px solid #000'
            }}
        >
            {getThemeIcon()}
        </button>
    )
}

