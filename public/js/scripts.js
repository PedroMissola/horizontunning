lucide.createIcons();

const AppCore = {
    clamp: (val, min, max) => Math.min(Math.max(parseFloat(val) || 0, parseFloat(min)), parseFloat(max)),

    log: (msg, type = 'info') => {
        const styles = { info: 'color: #3b82f6', warn: 'color: #eab308', error: 'color: #ef4444' };
        console.log(`%c[TUNING-CORE] ${msg}`, styles[type] || styles.info);
    },

    animate: (el, animationClass = 'animate-fade-in') => {
        el.classList.add(animationClass);
        el.addEventListener('animationend', () => el.classList.remove(animationClass), { once: true });
    },

    showToast: (msg, type = 'success') => {
        const toast = document.createElement('div');
        const mapEstilo = {
            error: { borda: 'border-l-red-500 text-red-200', icone: 'alert-triangle', corIcone: 'text-red-400' },
            warn: { borda: 'border-l-amber-500 text-amber-200', icone: 'alert-circle', corIcone: 'text-amber-400' },
            info: { borda: 'border-l-blue-500 text-blue-200', icone: 'info', corIcone: 'text-blue-400' },
            success: { borda: 'border-l-emerald-500 text-neutral-100', icone: 'check-circle', corIcone: 'text-emerald-400' }
        };
        const cfg = mapEstilo[type] || mapEstilo.success;

        toast.className = `fixed bottom-5 right-5 px-4 py-3 rounded bg-neutral-900 border border-neutral-700 border-l-4 ${cfg.borda} shadow-2xl text-xs font-bold z-[9999] transition-all transform translate-y-0 opacity-100`;
        toast.innerHTML = `<div class="flex items-center gap-2"><i data-lucide="${cfg.icone}" class="w-4 h-4 ${cfg.corIcone}"></i> <span>${msg}</span></div>`;
        document.body.appendChild(toast);
        lucide.createIcons();
        setTimeout(() => {
            toast.style.opacity = '0';
            setTimeout(() => toast.remove(), 300);
        }, 3200);
    },

    setupScrollReveal: () => {
        const observer = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    entry.target.classList.add('animate-fade-in');
                    entry.target.classList.remove('reveal-on-scroll');
                    observer.unobserve(entry.target);
                }
            });
        }, { threshold: 0.15 });

        document.querySelectorAll('.reveal-on-scroll').forEach(el => {
            observer.observe(el);
        });
    },

    init: () => {
        AppCore.log("Iniciando Core de Tunagem...");
        document.documentElement.style.scrollBehavior = 'smooth';
        AppCore.setupScrollReveal();

        window.onerror = (msg, url, line) => {
            AppCore.log(`Erro no Front-end: ${msg} em ${url}:${line}`, 'error');
            return false;
        };
    }
};

document.addEventListener('DOMContentLoaded', () => {
    AppCore.init();
});