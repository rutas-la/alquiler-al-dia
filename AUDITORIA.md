# Auditoría de Alquiler al Día

Auditoría independiente hecha el 12/12/2026 por un revisor separado que no escribió el código. Encontró **24 hallazgos (6 altos, 11 medios, 7 bajos)**. Todos se corrigieron o se resolvieron con una decisión explícita. Después de las correcciones: `npx tsc --noEmit` sin errores y `npx jest` con **33 suites y 169 tests en verde**, incluidos 10 tests de regresión en `__tests__/audit-fixes.test.ts`.

## Cómo se resolvió cada hallazgo

| N° | Sev. | Hallazgo | Corrección |
|---|---|---|---|
| 1 | alta | app.json e íconos de otra app | Nombre, paquete `com.rutasla.alquileraldia`, scheme, colores e íconos propios; MANAGE_URL sale del paquete configurado |
| 2 | alta | Contrato ya empezado: monto de hoy en meses viejos y ajustes ya aplicados pedidos otra vez | El formulario pide "Alquiler de {primer mes}"; los ajustes hasta el primer mes anotado se consideran incluidos |
| 3 | alta | Primer mes vencido antes de empezar el contrato | `dueDateFor`: el vencimiento nunca es anterior al inicio |
| 4 | alta | Corregir el alquiler inicial dejaba ajustes con montos viejos | Los ajustes se recalculan en cadena con su factor |
| 5 | alta | Borrar un ajuste intermedio rompía los siguientes | Solo se puede borrar el último ajuste |
| 6 | alta | Editar el contrato borraba meses con cargos | Solo se borran meses vacíos (sin cobros ni cargos) |
| 7 | media | El monto manual de un mes se pisaba | Marca `rent_manual`; esos meses no se recalculan |
| 8 | media | El recibo usaba saldos actuales | El recibo se arma con los cobros y cargos hasta ese recibo |
| 9 | media | "En concepto de alquiler" aunque incluya expensas | Concepto según lo cobrado + nota "Comprobante entre particulares. No válido como factura" |
| 10 | media | `allowBackup` vs. "100% local" | Decisión: se mantiene (igual que las otras apps) para no perder datos al cambiar de teléfono; la privacidad y Ajustes lo explican; checkpoint del WAL al pasar a segundo plano |
| 11 | media | Respaldo marcado como hecho aunque se cancele | Pregunta "¿Guardaste el respaldo?" antes de marcarlo |
| 12 | media | Fecha de fin por defecto desde hoy | La fecha de fin sigue al inicio hasta que se toca |
| 13 | media | ICL trimestral por defecto en todos los países | Por moneda: ARS → IPC trimestral; EUR → IRAV anual; MXN → INPC anual; resto → porcentaje anual |
| 14 | media | WhatsApp a un número de otro país | Sin código de país y sin "+", no se arma el enlace y se pide completar el número |
| 15 | media | Aviso de ajuste con tono legal u oficial | Texto con los valores usados y "calculado con los valores que cargaste" |
| 16 | media | Ajuste saltado o viejo ofrecido como aviso | El mensaje por defecto excluye ajustes sin cambio y antiguos |
| 17 | media | Cambiar moneda no convertía ajustes | Cambio de moneda bloqueado si hay cobros, cargos o ajustes |
| 18 | baja | Respaldo sin validar reglas; números de recibo repetibles | Validación estricta al restaurar y numeración = máximo entre actual y respaldo |
| 19 | baja | Respaldo no consistente | La exportación corre dentro de una transacción |
| 20 | baja | "Un peso" en letras | Corregido ("un peso", "un dólar estadounidense") |
| 21 | baja | Índices con punto de miles | Pista de lectura bajo el campo y parseo revisado |
| 22 | baja | Deuda de contratos terminados invisible | Etiqueta de deuda de inquilino anterior en la lista |
| 23 | baja | `console.log` con montos | Eliminado |
| 24 | baja | Billing | Estado Pro guardado en caché local para funcionar sin conexión; sin clave de RevenueCat la app queda en plan gratis (documentado en PUBLICAR.md) |

## Revisión visual posterior
Con la demo web se revisaron todas las pantallas a 360×640. Se corrigió: totales en pesos y dólares que se cortaban (ahora uno por línea), montos enteros sin ",00", y botones con texto largo truncado.

---

# Informe original del auditor

# Auditoría: Alquiler al Día (Expo SDK 58 + SQLite)

Fecha: 2026-12-12. No se modificó ningún archivo del proyecto. Estado de partida: `npx tsc --noEmit` sin errores y `npx jest` con 32 suites y 159 tests en verde. Los casos marcados "(verificado)" se reprodujeron con un test aparte en `/tmp/auditprobe/probe.test.ts`, que corre contra el repositorio real con SQLite en memoria.

Severidad: **alta** = pierde plata o datos, o bloquea la publicación. **media** = da cifras o textos erróneos que el dueño va a creer. **baja** = detalle, pero real.

---

1. **[alta] app.json y los assets son de otra app ("Dulce Cuenta", una app de recetas)**
   - Dónde: `app.json:3` (name), `:4` (slug), `:20` (package `com.rutasla.dulcecuenta`), `:49` (scheme), `:50` (description: "Calcula el costo de tus recetas…"), `:15` (color rosa). También `package.json:2` y `assets/icon.png`, que es un cupcake.
   - Qué pasa: el APK se instalaría con el nombre "Dulce Cuenta" y el ícono de un cupcake. El application id de Play es permanente, así que no se podría corregir después. Además, `src/app/paywall.tsx:9` (MANAGE_URL) apunta a `com.rutasla.alquileraldia`, que no coincide con el paquete, y "Gestionar suscripción" abriría una ficha que no existe.
   - Arreglo: poner name "Alquiler al Día", slug, `package`/`bundleIdentifier` `com.rutasla.alquileraldia` (el mismo que MANAGE_URL), scheme, descripción en español del producto, íconos, splash y colores propios. Leer MANAGE_URL desde `Constants.expoConfig.android.package` para que no se vuelvan a desalinear.

2. **[alta] Contrato ya empezado: los meses anteriores salen con el alquiler de hoy, y encima la app pide ajustes ya aplicados**
   - Dónde: `src/components/ContractForm.tsx:169-185` y `src/domain/rent.ts:77-82` (`nextAdjustment`).
   - Qué pasa: el formulario pide "Alquiler que paga hoy" ("Si ya tuvo ajustes, pon el monto actual"), pero ese monto se guarda como `initial_rent` y se aplica a todos los meses desde `first_ym`. Los chips del mes ofrecen dos meses atrás. Ejemplo (verificado): contrato de 2025-03, ajuste trimestral, `first_ym` = 2025-09, monto de hoy $100.000.
     - Se generan 16 meses, todos a $100.000, aunque septiembre de 2025 valía menos. La deuda aparece inflada.
     - `nextAdjustment` devuelve el ajuste N° 2 (2025-09) como pendiente. Si el dueño aplica los 5 ajustes "atrasados", los compone sobre el monto actual y termina cobrando de más.
     - Con `first_ym` = mes actual pasa lo mismo cuando ese mes es de ajuste (por ejemplo, diciembre en un trimestral desde marzo): aparece "Ajuste pendiente" sobre un monto que probablemente ya lo incluye.
   - Arreglo:
     - Pedir "Alquiler del primer mes que vas a anotar ({mes})", no "el de hoy". Alternativa: si `first_ym < mes actual`, avisar que todos esos meses se crean con ese monto.
     - En `nextAdjustment`, considerar ya aplicados los slots `<= first_ym`, salvo que el usuario diga lo contrario: preguntar al crear "¿El monto ya incluye el ajuste de {mes}?".

3. **[alta] El primer mes nace vencido y con punitorio si el contrato empieza después del día de vencimiento**
   - Dónde: `src/data/repo.ts:295` (`dateInMonth(ym, due_day)`) y `src/domain/rent.ts:151-158`.
   - Qué pasa: el vencimiento de cada mes es el día `due_day` de ese mes, aunque sea anterior al inicio del contrato. Ejemplo (verificado): contrato del 12/12/2026 con vencimiento el día 10. Diciembre aparece "Atrasado 2 días" desde el día 1 y el punitorio sugerido es de $1.000. Además, el mes se cobra entero aunque el contrato empiece el 25.
   - Arreglo: si el `due_date` del primer mes es anterior a `start_date`, usar `start_date` (o el inicio + N días) como vencimiento. Opcional: ofrecer el prorrateo del primer y del último mes.

4. **[alta] Corregir el alquiler inicial deja los ajustes ya cargados con montos viejos, y los meses bajan**
   - Dónde: `src/data/repo.ts:217-252` (`updateContract`) y `rentAt` en `src/domain/rent.ts:22-26`.
   - Qué pasa: los `rent_changes` guardan montos absolutos. Ejemplo (verificado):
     - Inicial $100.000 y ajuste de abril a $110.000 (+10 %).
     - El dueño corrige el inicial a $200.000 (error de tipeo).
     - Enero a marzo quedan en $200.000, pero de abril en adelante siguen en $110.000: el alquiler baja 45 %.
     - El `prev_rent` del ajuste queda en $100.000 y el aviso de WhatsApp dice "pasa de $100.000 a $110.000".
   - Arreglo: al cambiar `initial_rent`, si hay ajustes, ofrecer recalcularlos con su factor (`rent = applyFactor(prev, factor)` en cadena) o bloquear la edición con un mensaje claro ("borra los ajustes y vuelve a aplicarlos").

5. **[alta] Al borrar un ajuste intermedio, los siguientes quedan con el monto viejo y el slot borrado ya no se vuelve a pedir**
   - Dónde: `src/data/repo.ts:343-357` (`deleteChange`/`recomputeRents`), `src/domain/rent.ts:77-82` y el diálogo en `src/app/property/[id]/index.tsx:205`.
   - Qué pasa: el diálogo promete "Los meses desde ahí vuelven a {prev}". Ejemplo (verificado): ajustes de abril ($110.000) y julio ($121.000); se borra el de abril.
     - Abril a junio vuelven a $100.000.
     - Julio sigue en $121.000, que se había calculado sobre $110.000.
     - `nextAdjustment` toma el ajuste más reciente (julio) y salta a octubre: el slot de abril desaparece y no se vuelve a ofrecer.
   - Arreglo: permitir borrar solo el último ajuste (el más reciente), o recalcular en cadena los posteriores con su factor. En `nextAdjustment`, buscar el primer slot sin ajuste registrado, no "el posterior al último".

6. **[alta] Al editar el contrato se borran meses con sus cargos sin aviso**
   - Dónde: `src/data/repo.ts:243-246` (`updateContract`) y `:262` (`endContract`).
   - Qué pasa: se eliminan los meses sin pagos que quedan fuera de [`first_ym`, fin], y por el `ON DELETE CASCADE` se borran también sus expensas, servicios y punitorios. Ejemplo (verificado): un cargo de expensas en diciembre, y el dueño acorta la fecha de fin a noviembre "para probar" y la vuelve a poner: el cargo desaparece para siempre (charges = 0). Lo mismo pasa al adelantar el inicio o el `first_ym`.
   - Arreglo: antes de guardar, contar los meses y cargos que se van a borrar y pedir confirmación ("Se borrarán 2 meses y 1 cargo"). Otra opción es no borrar los meses que tienen cargos, igual que con los pagos.

7. **[media] El monto puesto a mano en un mes se pisa sin avisar**
   - Dónde: `src/data/repo.ts:353-357` (`recomputeRents`), `:248` (`updateContract`) y `src/app/period/[id]/index.tsx:61`.
   - Qué pasa: la pantalla dice "Solo cambia este mes (por ejemplo, un mes proporcional)". Pero `applyAdjustment`/`deleteChange` reescriben la renta de todos los meses desde el ajuste, aunque tengan pagos, y `updateContract` hace lo mismo cuando cambia el inicial. Ejemplo (verificado): mayo puesto a mano en $123 pasa a $110.000 al aplicar el ajuste de abril, y enero proporcional ($50.000) vuelve al monto completo al editar el inicial.
   - Arreglo: guardar una marca `rent_manual` en `periods` y no recalcular esos meses (o preguntar).

8. **[media] El recibo se arma con los saldos actuales, no con los del momento del pago**
   - Dónde: `src/domain/receipts.ts:34` y `:44-48`, y `src/app/payment/[id].tsx:214-222`.
   - Qué pasa: el recibo N° 7 de un pago parcial del 5/12 dice "Saldo pendiente: $200.000". Si el 20/12 se paga el resto, al reenviar o imprimir el mismo N° 7 aparece "El mes queda totalmente pagado" y "Pagado hasta hoy: $500.000". Si después se aplica un ajuste retroactivo, cambia la línea "Alquiler". Un mismo número de recibo termina teniendo contenidos distintos, lo que es un riesgo entre partes.
   - Arreglo: calcular los totales solo con los pagos de ese mes con `receipt_no <=` el del recibo (o `created_at <=`), o congelar el texto o snapshot del recibo al emitirlo.

9. **[media] El recibo dice "en concepto de alquiler" aunque el pago cubra expensas o punitorios**
   - Dónde: `src/domain/receipts.ts:31-32` y `:55`.
   - Qué pasa: si el pago de $745.000 incluye $95.000 de expensas, el texto declara recibido "en concepto de alquiler" por el total. Tampoco aclara que es un comprobante entre particulares; la advertencia solo aparece en la pantalla (`payment/[id].tsx:275`), no en el recibo ni en el PDF.
   - Arreglo: usar "en concepto de alquiler y cargos de {mes}" cuando el mes tiene cargos, y agregar al pie del PDF y del texto "Comprobante entre particulares. No válido como factura."

10. **[media] `allowBackup: true` contradice el "100 % local" y la política de privacidad**
    - Dónde: `app.json:30`.
    - Qué pasa: Android Auto Backup sube `alquiler.db` (nombres, DNI y teléfonos de inquilinos, montos) a Google Drive sin que el dueño lo sepa, mientras la app dice "Tus datos se guardan en tu teléfono" (`settings.tsx:201` y `:213`). La ficha de Data Safety de Play tendría que declararlo. Además, con WAL (`services/database.ts:12`) la copia puede quedar inconsistente si no incluye el archivo `-wal`.
    - Arreglo: `allowBackup: false`, o bien reglas de backup explícitas y texto o política coherentes. Declarar también en Data Safety que RevenueCat procesa el historial de compras e identificadores.

11. **[media] "Guardar respaldo" marca el respaldo como hecho aunque el usuario cancele el envío**
    - Dónde: `src/app/settings.tsx:118-129` y `src/services/files.ts:75-80`.
    - Qué pasa: en Android, `Sharing.shareAsync` resuelve igual si se cierra la hoja de compartir sin elegir destino. Se guarda `lastBackupAt = hoy` y el aviso de respaldo (`HomeTab.tsx:242`), que es la única protección contra perder datos al cambiar de teléfono, desaparece 14 días aunque no exista ninguna copia.
    - Arreglo: no actualizar `lastBackupAt` hasta que el usuario lo confirme ("¿Pudiste guardarlo?"), o guardar además una copia con `StorageAccessFramework`/DocumentPicker en una carpeta que elija el usuario.

12. **[media] Fecha de fin por defecto calculada desde hoy, no desde el inicio**
    - Dónde: `src/components/ContractForm.tsx:33`.
    - Qué pasa: al cargar un contrato que empezó el 01/07/2024, el fin queda por defecto en 11/12/2028 (hoy + 24 meses) si el dueño no toca los chips. La app sigue generando meses y ajustes después del fin real y nunca avisa "Vence en X días".
    - Arreglo: recalcular el fin cuando cambia el inicio (inicio + 24 meses − 1 día) mientras el usuario no lo haya editado a mano, o dejarlo vacío y obligatorio.

13. **[media] Valores por defecto del ajuste: ICL trimestral para todos los países**
    - Dónde: `src/components/ContractForm.tsx:38-40`.
    - Qué pasa: el ICL se usaba con ajuste anual (Ley 27.551, ya derogada). "ICL cada 3 meses" no corresponde a ningún contrato típico, y un usuario de España o México recibe ICL como índice por defecto. Un dueño no técnico deja los valores por defecto y la app le calcula ajustes que su contrato no prevé.
    - Arreglo: obligar a elegir el método (sin valor por defecto), o usar valores por país según `settings.currency`/región (AR: IPC trimestral o cuatrimestral; ES: IRAV/IPC anual; MX: INPC anual).

14. **[media] Con WhatsApp sin código de país configurado, el mensaje puede ir a un número de otro país**
    - Dónde: `src/domain/phone.ts:1-20` y `src/app/onboarding.tsx:29`.
    - Qué pasa: si la región del teléfono no se detecta y la moneda es USD o EUR, `countryCode` queda vacío. "11 5555-1234" se convierte en `wa.me/1155551234`, que WhatsApp interpreta como un número de EE. UU. o Canadá (+1). El recibo, con nombre y montos, podría abrirse en el chat de un desconocido.
    - Arreglo: si no hay código de país y el número no empieza con "+", devolver null (WhatsApp pide elegir el contacto) y pedir el código en el onboarding como campo obligatorio.

15. **[media] Aviso de ajuste con lenguaje que suena a cálculo oficial o legal**
    - Dónde: `src/domain/messages.ts:12` ("según el contrato… se actualiza por ICL") y `src/app/contract/[id]/adjust.tsx:115` y `:160`.
    - Qué pasa: el mensaje al inquilino afirma "según el contrato" con el resultado de valores que tipeó el dueño, sin verificar. Si el dueño tipeó mal un índice, el mensaje lo presenta como lo que dispone el contrato. La pantalla de ajuste tampoco dice que el resultado sale de los valores cargados (solo aparece en Ajustes, `settings.tsx:209`).
    - Arreglo:
      - Texto del mensaje: "te aviso que, con los valores de {índice} que tomé ({detalle}), el alquiler desde {mes} pasa de… a…".
      - En la pantalla de ajuste: "Cálculo con los valores que cargaste. Verifícalo con tu contrato y la fuente oficial."
      - Incluir `change.detail` (los valores usados) en el aviso.

16. **[media] Un ajuste "saltado" o un ajuste viejo se ofrecen como aviso al inquilino**
    - Dónde: `src/app/contract/[id]/message.tsx:18`.
    - Qué pasa: sin el parámetro `change`, toma el último `rent_change` del contrato, aunque sea la marca "Sin cambio (ya incluido)" (factor 1). El dueño puede mandar "pasa de $650.000 a $650.000 (+0,00 %)", o un ajuste de hace un año.
    - Arreglo: excluir los cambios con `rent === prev_rent` y ofrecer la plantilla "adjustment" solo si el ajuste es del mes actual o del próximo.

17. **[media] Cambiar de moneda no convierte los ajustes guardados**
    - Dónde: `src/data/repo.ts:221-227` y `:248`, y `ContractForm.tsx:64-73`.
    - Qué pasa: la conversión de decimales (USD a CLP) solo se aplica a `initial_rent` y al depósito. Los `rent_changes` quedan en las unidades menores de la moneda anterior: un ajuste de US$ 700,00 (70000) pasa a ser CLP 70.000 en los meses siguientes, es decir, 100 veces más.
    - Arreglo: bloquear el cambio de moneda si hay ajustes registrados, o convertir también los `rent_changes`.

18. **[baja] El respaldo no valida reglas que la app sí exige, y restaurar uno viejo puede repetir números de recibo**
    - Dónde: `src/data/backup.ts:239-262` y `:332-334`.
    - Qué pasa:
      - Acepta contratos con `initial_rent = 0`, `first_ym` fuera del contrato, `status='ended'` sin `ended_on`, varios `rent_changes` en el mismo mes y pagos de meses fuera del contrato.
      - Al restaurar un respaldo anterior a ciertos recibos ya enviados, `nextReceipt` vuelve a max+1 del respaldo, y los números 11 a 15 ya entregados a inquilinos se reemiten con otro contenido.
      - Restaurar en el plan gratis evita el límite de 1 inmueble.
    - Arreglo:
      - Aplicar las mismas reglas que `checkContract` y validar la unicidad `(contract_id, effective_ym)`.
      - Conservar `max(nextReceipt actual, del respaldo)` al restaurar.
      - Opcional: `UNIQUE(receipt_no)` en `payments`.

19. **[baja] El respaldo no es una foto consistente**
    - Dónde: `src/data/backup.ts:30-32`.
    - Qué pasa: las 7 tablas se leen con lecturas separadas, fuera de una transacción. Un `syncPeriods` o un cobro que entre en el medio (por ejemplo, a medianoche o con un doble toque) puede producir un archivo con un pago que apunta a un mes no exportado, y `parseBackup` después lo rechaza ("mes inexistente"). El dueño descubre que el respaldo es inválido justo cuando lo necesita.
    - Arreglo: leer todo dentro de `db.withTransactionAsync` y validar el archivo generado con `parseBackup` antes de compartirlo.

20. **[baja] Monto en letras: concordancia para 1**
    - Dónde: `src/domain/words.ts:64-71`.
    - Qué pasa: 1 dólar sale como "dólares estadounidenses uno con 00/100" (verificado). Los demás casos probados están bien: veintiún mil, ciento veintiún mil, un millón, mil millones, cien mil.
    - Arreglo: si `whole === 1`, usar la forma singular ("un dólar estadounidense con 00/100", "un peso…").

21. **[baja] Lectura de índices con punto de miles**
    - Dónde: `src/domain/numbers.ts` (`parseDecimal`).
    - Qué pasa: "1.234" (por ejemplo CVS o CER copiado con separador de miles) se lee como 1,234. Con dos valores mal leídos, el factor puede salir ×1000 o ÷1000. `suspiciousFactor` frena los casos extremos, pero no si ambos valores se leen igual de mal.
    - Arreglo: si el texto tiene un solo punto seguido de exactamente 3 dígitos, mostrar la interpretación ("¿1.234 o 1,234?") en el hint, que hoy ya existe solo en `index-value.tsx`, también en la pantalla de ajuste.

22. **[baja] Deuda de contratos terminados invisible en la lista de inmuebles**
    - Dónde: `src/domain/overview.ts:60-70`.
    - Qué pasa: `debt` y `lateMonths` miran solo el contrato activo. Un inquilino que se fue debiendo 2 meses deja de aparecer en la tarjeta del inmueble ("Disponible"). Solo figura en "Para atender" y dentro del detalle.
    - Arreglo: sumar la deuda de los contratos terminados en la tarjeta ("Ex inquilino debe $X").

23. **[baja] `console.log` olvidado imprime montos en logcat**
    - Dónde: `src/app/period/[id]/index.tsx:61`.
    - Qué pasa: `console.log("CHANGE", t)` se ejecuta en cada tecla del monto del mes.
    - Arreglo: quitarlo.

24. **[baja] Billing**
    - Dónde: `src/services/billing.ts:7-9` y `src/state/AppContext.tsx:79`.
    - Qué pasa:
      - Si el build de producción no tiene `EXPO_PUBLIC_REVENUECAT_ANDROID_KEY`, la app sale con "Pro estará disponible pronto" y nadie puede comprar.
      - `isPro` arranca en false hasta que responde `getCustomerInfo`, así que un usuario Pro ve la estrella o el paywall por un momento (y más tiempo sin red ni caché).
    - Arreglo: hacer fallar el build (`eas.json`/`app.config`) si falta la key en el perfil de producción, y cachear el último `isPro` en `settings`.

---

**Resumen:** 24 hallazgos: 6 de severidad alta, 11 media y 7 baja.

Lo que quedó bien:
- Unicidad del número de recibo ante doble toque (MAX+1 dentro de la transacción).
- Restauración atómica.
- Validación de integridad referencial del respaldo.
- Cálculo de fechas con fin de mes y años bisiestos en los slots.
- Ventana y composición del IPC (verificadas).
- Totales separados por moneda.
- Sin llamadas de red propias: solo RevenueCat y los enlaces que toca el usuario.
- Sin permisos peligrosos en `app.json`.
