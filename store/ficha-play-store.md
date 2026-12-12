# Ficha de Google Play: Dulce Cuenta

## Datos básicos
- **Nombre de la app (30 car.):** Dulce Cuenta: Costos y Pedidos
- **Paquete:** com.rutasla.dulcecuenta
- **Categoría:** Empresa (Business)
- **Etiquetas:** pequeños negocios, productividad, comida
- **Correo de contacto:** [CORREO DE CONTACTO]
- **Política de privacidad:** https://rutas-la.github.io/dulce-cuenta/privacidad.html (archivo `docs/privacidad.html`; ver PUBLICAR.md)
- **Público objetivo:** 18+
- **Anuncios:** No contiene anuncios

## Descripción breve (80 car.)
Calcula el costo de tus recetas, ponle precio justo y organiza pedidos y señas.

## Descripción completa
¿Cuánto te cuesta de verdad esa torta? ¿Estás cobrando tu trabajo? Dulce Cuenta hace las cuentas por ti.

Hecha para reposteras y reposteros que venden desde casa: tortas, pasteles, cupcakes, alfajores, galletas, budines, postres y mesas dulces.

✔ Carga tus ingredientes con el precio al que los compras (kilo, litro, docena, paquete)
✔ Arma tus recetas y mira el costo real: ingredientes, empaque, imprevistos, gas o luz del horno y tu hora de trabajo
✔ Precio sugerido con la ganancia que elijas, redondeado como te guste
✔ Si sube la harina, todas tus recetas se recalculan y te avisamos cuál dejó de darte ganancia
✔ Usa tazas y cucharadas: indica cuánto pesa una taza y la app convierte sola
✔ Anota pedidos con fecha de entrega, seña (anticipo) y saldo
✔ Envía el presupuesto por WhatsApp con un toque, ya escrito
✔ Mira qué entregas hoy, mañana y esta semana
✔ Ganancia del mes y lo que más te deja
✔ Funciona sin internet y sin cuentas: tus datos quedan en tu teléfono
✔ Respaldo en un archivo que guardas donde quieras
✔ Pesos, soles, quetzales, euros, dólares y más

Gratis hasta 5 recetas, con pedidos ilimitados. Dulce Cuenta Pro: recetas ilimitadas, lista de compras automática, presupuesto en PDF, ganancias de meses anteriores y exportación a Excel.

Sin publicidad. Sin permisos innecesarios.

## Capturas (1080×1920, en `store/capturas/`)
1. `01-pedidos.png`: pedidos de hoy, mañana y la semana, con señas y saldos
2. `02-recetas.png`: recetas con costo, precio y alertas de ganancia baja
3. `03-costo-receta.png`: de dónde sale el costo y precio sugerido
4. `04-presupuesto-whatsapp.png`: presupuesto listo para WhatsApp
5. `05-ganancias.png`: ganancia del mes y lo que más te dejó
6. `06-lista-compras.png`: lista de compras para los pedidos (Pro)
7. `07-insumos.png`: ingredientes con precio por kilo
8. `08-pro.png`: pantalla Pro

Textos sugeridos para poner sobre las capturas (opcional): "Sabe cuánto te cuesta cada torta", "Precio justo con tu ganancia", "Presupuestos por WhatsApp en un toque", "Tus pedidos y señas, ordenados".

## Recursos gráficos
- Icono 512×512: `store/icon-512.png`
- Gráfico de funciones 1024×500: `store/feature-graphic.png`

## Seguridad de los datos (formulario "Data safety")
La app no tiene servidores ni cuentas: recetas, pedidos y clientes nunca salen del teléfono, salvo que el usuario comparta él mismo un archivo de respaldo o mensaje. Google no cuenta eso como recopilación. La copia de seguridad automática de Android (`allowBackup=true`) guarda los datos en la cuenta de Google del propio usuario, cifrada por Google. Eso tampoco cuenta como recopilación por parte del desarrollador. Lo único que sale del dispositivo hacia un tercero lo envía el SDK de RevenueCat para validar la suscripción.

- ¿Recopila o comparte datos de usuario? **Sí, recopila** (solo lo de RevenueCat). **No comparte**, porque RevenueCat actúa como proveedor de servicio.
- ¿Todos los datos se cifran en tránsito? **Sí**.
- ¿Ofreces una forma de pedir la eliminación? **Sí**: `…/privacidad.html#borrar-datos`.

| Categoría → tipo | Recopilado | Obligatorio | Finalidad |
|---|---|---|---|
| Información financiera → Historial de compras | Sí (RevenueCat) | Obligatorio | Funcionalidad de la app (validar Pro) |
| IDs de dispositivo u otros → ID de usuario de la app (aleatorio, de RevenueCat) | Sí | Obligatorio | Funcionalidad de la app |

Ningún dato se usa para publicidad ni analítica, y ninguno se vende. Antes de enviar, compara con la guía actual de RevenueCat para el formulario de Google Play.

**Eliminación de cuenta:** la app no crea cuentas. En el formulario marca que la app no permite crear cuentas.

## Clasificación de contenido
Cuestionario IARC: app de negocios o utilidad, sin violencia, sin contenido sexual, sin apuestas, sin interacción entre usuarios y sin compras aparte de la suscripción. Resultado esperado: **Para todos / PEGI 3**.

## Declaraciones adicionales
- **Acceso a la app:** no hay inicio de sesión y todo funciona sin cuenta, así que no hace falta cuenta de prueba.
- **Funciones financieras:** no ofrece préstamos ni pagos. Es una calculadora de costos y agenda de pedidos. Elige "Ninguna de las anteriores".
- **Permisos:** `INTERNET` y `com.android.vending.BILLING` (pagos de Google Play). No pide permisos sensibles.
