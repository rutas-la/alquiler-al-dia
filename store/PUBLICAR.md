# Cómo publicar Alquiler al Día en Google Play

Todo lo técnico está listo. Estos pasos necesitan tus cuentas, así que los haces tú (o me das acceso por conector y los hago contigo).

## 1. Cuentas (una sola vez)
1. **Google Play Console**: https://play.google.com/console (pago único de 25 USD; verificación de identidad).
   - Las cuentas personales nuevas deben hacer una **prueba cerrada con al menos 12 testers durante 14 días** antes de poder publicar en producción.
   - Para cobrar suscripciones: Configuración → **Perfil de pagos** (cuenta bancaria).
2. **Expo (EAS)**: https://expo.dev/signup (gratis). Compila y firma la app en la nube.
3. **RevenueCat**: https://app.revenuecat.com (gratis hasta 2.500 USD/mes).

## 2. Sin servidor
La app no usa backend: los datos quedan en el teléfono y Pro lo valida Google Play a través de RevenueCat. No hay nada que desplegar.

## 2b. Repositorio
Crear el repo vacío y privado `alquiler-al-dia` en https://github.com/new (sin README). Después se sube el código del zip `alquiler-al-dia-codigo.zip`.

## 3. Compilar el AAB firmado
```bash
npm install
npx eas-cli@latest login
npx eas-cli@latest init                        # vincula el proyecto a tu cuenta Expo
npx eas-cli@latest env:create --name EXPO_PUBLIC_REVENUECAT_ANDROID_KEY --value "goog_..." --environment production --visibility plaintext
npx eas-cli@latest build -p android --profile production
```
EAS genera y guarda la clave de firma. Si te olvidás la clave de RevenueCat la app compila y funciona en el plan gratis, pero la pantalla Pro dice "disponible pronto": no subas a producción sin ella. Al terminar descargas el `.aab`.
Para probar en tu teléfono antes: `npx eas-cli@latest build -p android --profile preview` (genera un APK instalable).

## 4. Crear la app en Play Console
1. Crear app → nombre "Alquiler al Día: Inquilinos", idioma español (Latinoamérica), App, Gratis.
2. Completar con `store/ficha-play-store.md`: descripción, capturas (`store/capturas/`), icono 512 (`store/icon-512.png`), gráfico (`store/feature-graphic.png`), política de privacidad, seguridad de datos, clasificación de contenido, público objetivo, anuncios: no.
3. Política de privacidad: ya publicada en https://rutas-la.github.io/politicas/alquiler-al-dia/privacidad.html (ya tiene el correo de contacto apps.ba.digital@gmail.com y el responsable BA Digital).

## 5. Suscripciones
1. Subir primero el AAB a **Prueba interna** (las suscripciones necesitan una versión subida con la librería de facturación).
2. Monetizar → Suscripciones: crear `alquiler_pro_mensual` (plan base `mensual`, 3,99 USD) y `alquiler_pro_anual` (plan base `anual`, 24,99 USD). Opcional: oferta de prueba gratis 7 días. Precios locales en `store/precios.md`.
3. RevenueCat: añadir app Android con el paquete `com.rutasla.alquileraldia`, subir la credencial de cuenta de servicio de Play, importar los productos, crear entitlement `pro` y offering `default` con paquetes mensual y anual. Copiar la clave pública `goog_...` a EAS (paso 3) y recompilar.

## 6. Antes de enviar: completar datos legales
- `docs/privacidad.html` y `store/ficha-play-store.md`: correo de contacto (apps.ba.digital@gmail.com) y responsable (BA Digital) ya completados.
- Política de privacidad: ya publicada en https://rutas-la.github.io/politicas/alquiler-al-dia/privacidad.html (repo público `rutas-la/politicas`, GitHub Pages). Si cambias el texto de `docs/privacidad.html`, copia el archivo también a `politicas/alquiler-al-dia/privacidad.html` e `index.html`.

## 7. Pruebas y lanzamiento
0. Probar en el teléfono antes: cargar tu inmueble real con el contrato, registrar un cobro, mandar el recibo por WhatsApp, cargar los índices y simular un ajuste, hacer un respaldo y restaurarlo.
1. Prueba interna → instalar desde Play con tu cuenta → comprar con una tarjeta de prueba (licencia de pruebas en Play Console).
2. Prueba cerrada con 12+ testers durante 14 días (si tu cuenta es personal).
3. Producción → enviar a revisión (normalmente 1 a 7 días).

Para subir automáticamente desde la terminal: `npx eas-cli@latest submit -p android --profile production` (requiere la clave JSON de una cuenta de servicio de Google Play).
