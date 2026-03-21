import tailwindcss from '@tailwindcss/vite'

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2024-11-01',
  ssr: false,
  devtools: { enabled: true },
  modules: ['@pinia/nuxt', '@nuxtjs/supabase', 'nuxt-headlessui', '@vite-pwa/nuxt'],

  pwa: {
    manifest: {
      name: 'Basadrino',
      short_name: 'Basadrino',
      description: 'Prepárate para la UNJBG con el estilo Duolingo',
      theme_color: '#4f46e5',
      background_color: '#ffffff',
      icons: [
        {
          src: 'https://qsxbxzqqjhvozixaxkaa.supabase.co/storage/v1/object/public/datos/2026-03-21%20152838.png',
          sizes: '192x192',
          type: 'image/png',
        },
        {
          src: 'https://qsxbxzqqjhvozixaxkaa.supabase.co/storage/v1/object/public/datos/2026-03-21%20152838.png',
          sizes: '512x512',
          type: 'image/png',
          purpose: 'any maskable',
        },
      ],
    },
    workbox: {
      navigateFallback: '/index.html',
      globPatterns: ['**/*.{js,css,html,png,svg,ico}'],
    },
    devOptions: {
      enabled: true,
      type: 'module',
    },
  },

  // Pinia configuration
  pinia: {
    storesDirs: ['./stores/**'],
  },

  // Supabase configuration
  supabase: {
    url:
      process.env.SUPABASE_URL ||
      process.env.NUXT_PUBLIC_SUPABASE_URL ||
      process.env.VITE_SUPABASE_URL,
    key:
      process.env.SUPABASE_KEY ||
      process.env.NUXT_PUBLIC_SUPABASE_KEY ||
      process.env.VITE_SUPABASE_ANON_KEY,
    redirectOptions: {
      login: '/login',
      callback: '/confirm',
      exclude: ['/', '/register'],
    },
  },

  // Vite configuration for Tailwind 4
  vite: {
    plugins: [tailwindcss()],
  },

  css: ['~/assets/main.css'],

  app: {
    head: {
      title: 'Basadrino — Simulador de Admisión UNJBG',
      htmlAttrs: {
        lang: 'es',
      },
      meta: [
        { charset: 'utf-8' },
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        {
          name: 'description',
          content:
            'Estudia el temario oficial, practica con preguntas tipo examen y gestiona el contenido para el examen de admisión de la UNJBG.',
        },
        { name: 'format-detection', content: 'telephone=no' },
        // [EDITABLE] TÍTULO Y DESCRIPCIÓN PARA REDES SOCIALES (Open Graph)
        { property: 'og:type', content: 'website' },
        { property: 'og:title', content: 'Basadrino — Simulador de Admisión UNJBG' },
        {
          property: 'og:description',
          content:
            'Estudia el temario oficial, practica con preguntas tipo examen y gestiona el contenido para el examen de admisión de la UNJBG.',
        },
        { property: 'og:image', content: '/og-image.png' }, // [EDITABLE] Imagen de previsualización
        // [EDITABLE] TÍTULO Y DESCRIPCIÓN PARA TWITTER
        { name: 'twitter:card', content: 'summary_large_image' },
        { name: 'twitter:title', content: 'Basadrino — Simulador de Admisión UNJBG' },
        {
          name: 'twitter:description',
          content:
            'Estudia el temario oficial, practica con preguntas tipo examen y gestiona el contenido para el examen de admisión de la UNJBG.',
        },
        { name: 'twitter:image', content: '/og-image.png' },
      ],
      link: [
        { rel: 'icon', type: 'image/x-icon', href: '/favicon.ico' },
        { rel: 'preconnect', href: 'https://fonts.googleapis.com' },
        { rel: 'preconnect', href: 'https://fonts.gstatic.com', crossorigin: '' },
        {
          rel: 'stylesheet',
          href: 'https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800;900&family=Plus+Jakarta+Sans:wght@500;600;700;800&display=swap',
        },
      ],
    },
  },
})
