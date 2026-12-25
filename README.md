# DRAFTFORGE

Offline PDF to AutoCAD converter that runs in the browser. Drop a vector PDF drawing in, compare the converted CAD against the source, and export a DXF drawn 1:1 at paper size. Nothing is uploaded.

**[Open the live app](https://pdf2dwg2dxf2.netlify.app/)** - no download or install needed.

![DRAFTFORGE showing the built-in sample drawing](docs/preview.png)

```
PDF --PDF.js--> operator list --src/engine.js--> clip, dash, arc fit, hatch --> DXF R2010 (AC1024) --AutoCAD Save As--> DWG
```

## Run

**Use it:** open **[pdf2dwg2dxf2.netlify.app](https://pdf2dwg2dxf2.netlify.app/)** in Edge or Chrome. It starts with a built-in sample drawing; drop your own PDF on the left panel. The PDF is converted inside your browser tab and is not sent to the site.

**Develop it:** this repository holds the source. Fork it and build your own copy (Node 20 or newer, no npm dependencies):

```bash
git clone https://github.com/<your-username>/draftforge-pdf-to-dxf
cd draftforge-pdf-to-dxf
npm run build      # writes dist/draftforge.html
```

**Getting a .DWG:** browsers cannot write Autodesk's binary DWG format. Open the exported DXF in AutoCAD or AutoCAD LT and use **Save As > DWG**, or batch-convert with the free ODA File Converter.

## Features

- Reads PDF drawing operators directly: clipping paths, dash patterns, nonzero and even-odd fills, colours, line widths and page rotation.
- Recovers real geometry: Bezier curves that are circular become `ARC` and `CIRCLE`; the rest become `LINE` and `LWPOLYLINE` with bulges; fills become solid `HATCH`.
- Two text modes: **exact outlines** keeps outlined text as solid fills so it looks the same; **editable TEXT** replaces outlines with live text using the PDF's hidden search strings.
- Split view of converted CAD against source PDF, layer on/off, inch or mm units, line weight scale and curve tolerance.
- Exports all sheets in one DXF, the current sheet, or one DXF per sheet in a zip.

## Layers in the DXF

| Layer | Contents |
|---|---|
| `PDF-LW-x.xx` | Lines, arcs, circles and polylines, grouped by plotted line weight (mm) |
| `PDF-FILL` | Solid fills |
| `PDF-TEXT-GLYPHS` | Text as exact outline fills |
| `PDF-TEXT` | Live text |
| `PDF-TEXT-HIDDEN` | Off and non-plotting: the PDF's invisible search strings, so FIND still works |

## Source layout

| Path | What it is |
|---|---|
| `src/engine.js` | PDF operators to CAD entities to DXF. Runs in the browser and in Node. |
| `src/app.js` | Interface, preview, export and the generated sample PDF |
| `src/template.html`, `src/style.css` | Page markup and styles |
| `src/dxf-template.js` | Empty R2010 DXF that entities are inserted into |
| `vendor/` | PDF.js 3.11.174, unmodified |
| `scripts/build.mjs` | Inlines everything into `dist/draftforge.html` |

## Build and test

```bash
npm run build      # rebuild dist/draftforge.html after editing src/
npm test           # build, entities, units, layer plot styles, arc fitting
```

CI also opens the converted sample with [ezdxf](https://github.com/mozman/ezdxf) and fails on any audit error.

## Limits

- A PDF holds the plotted sheet, not the model. Original layers, blocks, dimensions and viewport scales are not in it.
- Raster images in a PDF are not converted, and scanned PDFs have no vectors to recover. Password-protected PDFs are not supported.
- Real PDF text is exported as `TEXT`, so its look depends on the fonts installed where the DXF is opened.
- The automated checks use ezdxf, not AutoCAD itself.

## Security

See [SECURITY.md](SECURITY.md). Respect the ownership notices on the drawings you convert.

## License

MIT, see [LICENSE](LICENSE). Copies and forks must keep the copyright and license notice. Bundled components are listed in [THIRD_PARTY.md](THIRD_PARTY.md).
