# Ficha de Google Play: Alquiler al Día

## Datos básicos
- **Nombre de la app (30 car.):** Alquiler al Día: Inquilinos
- **Paquete:** com.rutasla.alquileraldia
- **Categoría:** Finanzas (alternativa: Empresa)
- **Etiquetas:** finanzas personales, bienes raíces, productividad
- **Correo de contacto:** apps.ba.digital@gmail.com
- **Desarrollador / responsable:** BA Digital
- **Política de privacidad:** https://rutas-la.github.io/alquiler-al-dia/privacidad.html (archivo `docs/privacidad.html`; ver PUBLICAR.md)
- **Público objetivo:** 18+
- **Anuncios:** No contiene anuncios

## Descripción breve (80 car.)
Cobros, ajustes por ICL o IPC y recibos de tus alquileres, sin planillas.

## Descripción completa
¿Alquilás un departamento, una casa o un local y llevás todo en un cuaderno o en Excel? Alquiler al Día ordena tus alquileres en el teléfono.

Hecha para dueños particulares que alquilan una o varias propiedades sin inmobiliaria.

✔ Cada inmueble con su inquilino, contrato, día de vencimiento y depósito
✔ Mes por mes: qué se cobró, qué se debe y cuántos días de atraso lleva
✔ Ajustes por ICL, IPC (inflación), CER, CVS, porcentaje fijo o monto manual, cada 3, 4, 6 o 12 meses
✔ Te avisa cuándo toca ajustar y calcula el nuevo alquiler con los índices que cargás
✔ Expensas, luz, ABL y otros cargos sumados al mes
✔ Recibo numerado con el monto en letras, listo para mandar por WhatsApp
✔ Recordatorios de vencimiento, aviso de atraso y aviso de ajuste por WhatsApp, ya escritos
✔ Interés por mora diario si lo pactaste en el contrato
✔ Alquileres en pesos y en dólares, separados
✔ Aviso cuando un contrato está por terminar
✔ Funciona sin internet y sin cuentas: tus datos quedan en tu teléfono
✔ Respaldo en un archivo que guardás donde quieras

Gratis con 1 inmueble, sin límite de meses ni cobros. Alquiler al Día Pro: inmuebles ilimitados, recibo en PDF para imprimir o firmar, resumen anual para tu declaración y exportación a Excel.

La app no se conecta a ningún servicio de índices: anotás los valores publicados por el BCRA o el INDEC (la app trae los enlaces). Así funciona siempre, aunque cambie una página.

Sin publicidad. Sin permisos innecesarios.

## Capturas (1080×1920, en `store/capturas/`)
1. `01-inicio.png`: cobrado y por cobrar del mes, deuda atrasada y lo que hay que atender
2. `02-inmuebles.png`: inmuebles con deuda y próximo ajuste
3. `03-inmueble.png`: contrato, ajuste pendiente y meses
4. `04-ajuste-ipc.png`: cálculo del ajuste por IPC con redondeo
5. `05-mes.png`: alquiler, expensas, cobrado y saldo del mes
6. `06-recibo.png`: recibo con monto en letras, listo para WhatsApp
7. `07-cobros.png`: todos los cobros, resumen anual y Excel
8. `08-indices.png`: índices ICL e IPC cargados

Textos sugeridos para poner sobre las capturas (opcional): "Sabé quién te debe y desde cuándo", "El ajuste por ICL o IPC, calculado", "Recibos por WhatsApp en un toque", "Pesos y dólares, cada uno en su lugar".

## Recursos gráficos
- Icono 512×512: `store/icon-512.png`
- Gráfico de funciones 1024×500: `store/feature-graphic.png`

## Seguridad de los datos (formulario "Data safety")
La app no tiene servidores ni cuentas: inmuebles, contratos, inquilinos y cobros nunca salen del teléfono, salvo que el usuario comparta él mismo un respaldo, recibo o mensaje. Google no cuenta eso como recopilación. La copia de seguridad automática de Android (`allowBackup=true`) guarda los datos en la cuenta de Google del propio usuario, cifrada por Google; tampoco es recopilación del desarrollador. Lo único que sale hacia un tercero lo envía el SDK de RevenueCat para validar la suscripción.

- ¿Recopila o comparte datos de usuario? **Sí, recopila** (solo lo de RevenueCat). **No comparte**, porque RevenueCat actúa como proveedor de servicio.
- ¿Todos los datos se cifran en tránsito? **Sí**.
- ¿Ofrecés una forma de pedir la eliminación? **Sí**: `…/privacidad.html#borrar-datos`.

| Categoría → tipo | Recopilado | Obligatorio | Finalidad |
|---|---|---|---|
| Información financiera → Historial de compras | Sí (RevenueCat) | Obligatorio | Funcionalidad de la app (validar Pro) |
| IDs de dispositivo u otros → ID de usuario de la app (aleatorio, de RevenueCat) | Sí | Obligatorio | Funcionalidad de la app |

Ningún dato se usa para publicidad ni analítica, y ninguno se vende. Antes de enviar, compará con la guía actual de RevenueCat para el formulario de Google Play.

**Eliminación de cuenta:** la app no crea cuentas. En el formulario marcá que la app no permite crear cuentas.

## Clasificación de contenido
Cuestionario IARC: app de utilidad o finanzas personales, sin violencia, sin contenido sexual, sin apuestas, sin interacción entre usuarios y sin compras aparte de la suscripción. Resultado esperado: **Para todos / PEGI 3**.

## Declaraciones adicionales
- **Acceso a la app:** no hay inicio de sesión; todo funciona sin cuenta.
- **Funciones financieras:** no ofrece préstamos, pagos, inversiones ni cripto. Es un registro de cobros de alquiler. En la declaración de funciones financieras elegí "Ninguna de las anteriores" (o "Otro: registro de cobros personales" si Play lo pide).
- **Permisos:** `INTERNET` y `com.android.vending.BILLING` (pagos de Google Play). No pide permisos sensibles.
- **Recibos:** la app aclara en cada recibo que es un comprobante entre particulares y no una factura.
