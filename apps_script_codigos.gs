// ═══ Pegar DENTRO de doPost(e), justo ANTES de la línea:   throw new Error("Acción no válida: " + action);
// Después: Implementar → Gestionar implementaciones → ✏️ → Versión: "Nueva versión" → Implementar.

    // 🟢 8) LISTAR CÓDIGOS EXISTENTES
    // Devuelve todos los códigos que ya están en las hojas PRODUCTOS y NUEVOS (columna con encabezado CODIGO),
    // para que la app siga el consecutivo desde el más alto y nunca repita uno.
    if (action === "list_codes") {
      const ss = SpreadsheetApp.getActiveSpreadsheet();
      const codes = [];
      [PRODUCTS_SHEET, "NUEVOS"].forEach(name => {
        const sh = ss.getSheetByName(name);
        if (!sh) return;
        const lastRow = sh.getLastRow(), lastCol = sh.getLastColumn();
        if (lastRow < 1 || lastCol < 1) return;
        // El encabezado CODIGO puede estar en cualquiera de las primeras 5 filas
        const top = sh.getRange(1, 1, Math.min(5, lastRow), lastCol).getValues();
        for (let r = 0; r < top.length; r++) {
          const c = top[r].findIndex(v => String(v).trim().toUpperCase() === "CODIGO");
          if (c === -1) continue;
          if (lastRow > r + 1) {
            sh.getRange(r + 2, c + 1, lastRow - r - 1, 1).getValues()
              .forEach(([v]) => { const s = String(v || "").trim().toUpperCase(); if (s) codes.push(s); });
          }
          break;
        }
      });
      output.setContent(JSON.stringify({ ok: true, data: codes }));
      return output;
    }

    // 🟢 9) ACTUALIZAR UNA FACTURA REENVIADA (busca cada fila por su CODIGO en PRODUCTOS)
    // - products: filas con CODIGO → si el código ya está en la hoja, se sobrescribe ESA fila (no se duplica).
    // - quitar:   códigos que se habían enviado antes con esta factura y ya no están en ella → se borran esas filas.
    // Solo toca filas cuyo código viene en la petición: las demás facturas no se tocan.
    // Devuelve los códigos que no encontró, para que la app los agregue como nuevos (create_products).
    if (action === "update_products") {
      const body = JSON.parse(e.postData.contents);
      const sh = SpreadsheetApp.getActiveSpreadsheet().getSheetByName(PRODUCTS_SHEET);
      const norm = s => String(s == null ? "" : s).normalize("NFD").replace(/[̀-ͯ]/g, "").toUpperCase().replace(/[^A-Z0-9]/g, "");
      const lastRow = sh.getLastRow(), lastCol = sh.getLastColumn();
      const top = sh.getRange(1, 1, Math.min(5, Math.max(lastRow, 1)), lastCol).getValues();
      let hRow = -1, cCol = -1;
      for (let r = 0; r < top.length && hRow === -1; r++) {
        const c = top[r].findIndex(v => norm(v) === "CODIGO");
        if (c !== -1) { hRow = r; cCol = c; }
      }
      if (hRow === -1) throw new Error("La hoja PRODUCTOS no tiene la columna CODIGO.");
      const headers = top[hRow].map(norm);
      const first = hRow + 2, n = lastRow - first + 1;
      const rowOf = {};
      if (n > 0) sh.getRange(first, cCol + 1, n, 1).getValues().forEach(([v], i) => {
        const s = String(v || "").trim().toUpperCase(); if (s && !(s in rowOf)) rowOf[s] = first + i;
      });

      const noEncontrados = []; let actualizados = 0;
      (body.products || []).forEach(p => {
        const code = String(p.CODIGO || "").trim().toUpperCase();
        const r = code && rowOf[code];
        if (!r) { noEncontrados.push(code); return; }
        const vals = {}; Object.keys(p).forEach(k => vals[norm(k)] = p[k]);
        // Escribe solo las columnas que vienen en el producto (las demás, con fórmulas o lo que sea, quedan igual)
        let c = 0;
        while (c < headers.length) {
          if (!headers[c] || !(headers[c] in vals)) { c++; continue; }
          const ini = c, fila = [];
          while (c < headers.length && headers[c] && headers[c] in vals) { fila.push(vals[headers[c]]); c++; }
          sh.getRange(r, ini + 1, 1, fila.length).setValues([fila]);
        }
        actualizados++;
      });

      // Borrar de abajo hacia arriba las filas que ya no están en la factura
      const filasBorrar = (body.quitar || [])
        .map(c => rowOf[String(c || "").trim().toUpperCase()]).filter(Boolean)
        .sort((a, b) => b - a);
      filasBorrar.forEach(r => sh.deleteRow(r));

      output.setContent(JSON.stringify({ ok: true, data: { actualizados, borrados: filasBorrar.length, noEncontrados } }));
      return output;
    }
