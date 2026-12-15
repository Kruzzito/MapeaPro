// Inicializar iconos de Lucide
lucide.createIcons();

// =====================================================================
// GESTIÓN DE PESTAÑAS
// =====================================================================
const tabDocBtn = document.getElementById('tabDocBtn');
const tabGenBtn = document.getElementById('tabGenBtn');
const docTabContent = document.getElementById('docTabContent');
const genTabContent = document.getElementById('genTabContent');

function switchTab(tab) {
    if (tab === 'doc') {
        docTabContent.classList.remove('hidden');
        genTabContent.classList.add('hidden');

        tabDocBtn.className = 'flex items-center gap-2 px-3 sm:px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm';
        tabGenBtn.className = 'flex items-center gap-2 px-3 sm:px-4 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-all text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white';
    } else {
        docTabContent.classList.add('hidden');
        genTabContent.classList.remove('hidden');

        tabGenBtn.className = 'flex items-center gap-2 px-3 sm:px-4 py-1.5 rounded-lg text-xs sm:text-sm font-semibold transition-all bg-white dark:bg-slate-900 text-indigo-600 dark:text-indigo-400 shadow-sm';
        tabDocBtn.className = 'flex items-center gap-2 px-3 sm:px-4 py-1.5 rounded-lg text-xs sm:text-sm font-medium transition-all text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-white';
    }
}

tabDocBtn.addEventListener('click', () => switchTab('doc'));
tabGenBtn.addEventListener('click', () => switchTab('gen'));

/**
 * Muestra notificaciones flotantes (Toast)
 */
function showToast(message, type = 'info') {
    const container = document.getElementById('toastContainer');
    const toast = document.createElement('div');
    
    const colors = {
        info: 'bg-slate-800 text-white dark:bg-slate-700',
        success: 'bg-emerald-600 text-white',
        warning: 'bg-amber-600 text-white',
        error: 'bg-rose-600 text-white'
    };

    toast.className = `${colors[type]} px-4 py-3 rounded-xl shadow-lg text-sm font-medium flex items-center gap-2 transform transition-all duration-300 translate-y-2 opacity-0 pointer-events-auto`;
    toast.innerHTML = `<span>${message}</span>`;
    
    container.appendChild(toast);
    
    requestAnimationFrame(() => {
        toast.classList.remove('translate-y-2', 'opacity-0');
    });

    setTimeout(() => {
        toast.classList.add('translate-y-2', 'opacity-0');
        setTimeout(() => toast.remove(), 300);
    }, 3000);
}

// =====================================================================
// LÓGICA COMPARTIDA PARA ÁRBOLES (SELECCIÓN Y RENDERIZADO)
// =====================================================================

/**
 * Cambia el estado de selección de un nodo y propaga hacia abajo (hijos).
 * No desmarca automáticamente la carpeta padre cuando se desmarcan todos sus hijos.
 */
function toggleNodeSelection(node, isChecked) {
    node.checked = isChecked;
    node.indeterminate = false;

    if (node.children && node.children.length > 0) {
        node.children.forEach(child => toggleNodeSelection(child, isChecked));
    }
}

/**
 * Actualiza estados visuales intermedios (indeterminate) hacia arriba sin desmarcar carpetas padre
 */
function updateParentIndeterminateStates(node) {
    if (node.type === 'file' || !node.children || node.children.length === 0) {
        return { checked: node.checked, indeterminate: false };
    }

    let anyChecked = false;
    let allChecked = true;

    node.children.forEach(child => {
        const state = updateParentIndeterminateStates(child);
        if (state.checked || state.indeterminate) {
            anyChecked = true;
        }
        if (!state.checked) {
            allChecked = false;
        }
    });

    if (allChecked && node.checked) {
        node.indeterminate = false;
    } else if (anyChecked && !allChecked) {
        node.indeterminate = true;
    } else {
        node.indeterminate = false;
    }

    return { checked: node.checked, indeterminate: node.indeterminate };
}

/**
 * Renderiza recursivamente cualquier árbol en un contenedor HTML
 */
function renderInteractiveTree(rootNode, container, onSelectionChange, searchQuery = '') {
    container.innerHTML = '';

    function matchesSearch(node, query) {
        if (!query) return true;
        if (node.name.toLowerCase().includes(query)) return true;
        if (node.children) {
            return node.children.some(child => matchesSearch(child, query));
        }
        return false;
    }

    function buildDom(node, depth = 0) {
        if (!matchesSearch(node, searchQuery)) return null;

        const wrapper = document.createElement('div');
        wrapper.className = 'flex flex-col';

        const row = document.createElement('div');
        row.className = 'flex items-center gap-1.5 py-1.5 px-2 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800/70 transition-colors group';
        row.style.paddingLeft = `${depth * 18 + 8}px`;

        // Botón expandir/colapsar para carpetas
        if (node.type === 'folder') {
            const toggleBtn = document.createElement('button');
            toggleBtn.type = 'button';
            toggleBtn.className = 'p-0.5 rounded hover:bg-slate-200 dark:hover:bg-slate-700 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 transition-transform';
            const iconName = node.expanded ? 'chevron-down' : 'chevron-right';
            toggleBtn.innerHTML = `<i data-lucide="${iconName}" class="w-3.5 h-3.5"></i>`;
            toggleBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                node.expanded = !node.expanded;
                renderInteractiveTree(rootNode, container, onSelectionChange, searchQuery);
            });
            row.appendChild(toggleBtn);
        } else {
            const spacer = document.createElement('span');
            spacer.className = 'w-4.5 inline-block shrink-0';
            row.appendChild(spacer);
        }

        // Checkbox
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.checked = node.checked;
        checkbox.indeterminate = !!node.indeterminate;
        checkbox.className = 'w-4 h-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 cursor-pointer accent-indigo-600';
        checkbox.addEventListener('change', (e) => {
            toggleNodeSelection(node, e.target.checked);
            updateParentIndeterminateStates(rootNode);
            renderInteractiveTree(rootNode, container, onSelectionChange, searchQuery);
            onSelectionChange();
        });
        row.appendChild(checkbox);

        // Icono de carpeta o archivo
        const iconSpan = document.createElement('span');
        iconSpan.className = node.type === 'folder'
            ? 'text-amber-500 dark:text-amber-400 shrink-0'
            : 'text-slate-400 dark:text-slate-500 shrink-0';
        iconSpan.innerHTML = node.type === 'folder'
            ? `<i data-lucide="${node.expanded ? 'folder-open' : 'folder'}" class="w-4 h-4"></i>`
            : `<i data-lucide="file" class="w-4 h-4"></i>`;
        row.appendChild(iconSpan);

        // Nombre
        const label = document.createElement('span');
        label.className = `text-xs sm:text-sm truncate cursor-pointer ${node.type === 'folder' ? 'font-medium text-slate-800 dark:text-slate-100' : 'text-slate-600 dark:text-slate-300'}`;
        label.textContent = node.name;
        label.addEventListener('click', () => {
            if (node.type === 'folder') {
                node.expanded = !node.expanded;
                renderInteractiveTree(rootNode, container, onSelectionChange, searchQuery);
            } else {
                checkbox.checked = !checkbox.checked;
                checkbox.dispatchEvent(new Event('change'));
            }
        });
        row.appendChild(label);

        wrapper.appendChild(row);

        // Hijos
        if (node.type === 'folder' && node.expanded && node.children && node.children.length > 0) {
            const childrenContainer = document.createElement('div');
            node.children.forEach(child => {
                const childEl = buildDom(child, depth + 1);
                if (childEl) childrenContainer.appendChild(childEl);
            });
            wrapper.appendChild(childrenContainer);
        }

        return wrapper;
    }

    const domTree = buildDom(rootNode, 0);
    if (domTree) container.appendChild(domTree);
    lucide.createIcons();
}

// =====================================================================
// PESTAÑA 1: DOCUMENTAR PROYECTO
// =====================================================================
const folderInput = document.getElementById('folderInput');
const generateBtn = document.getElementById('generateBtn');
const emptyState = document.getElementById('emptyState');
const workspace = document.getElementById('workspace');
const treeContainer = document.getElementById('treeContainer');
const selectionStats = document.getElementById('selectionStats');
const selectAllBtn = document.getElementById('selectAllBtn');
const deselectAllBtn = document.getElementById('deselectAllBtn');
const expandAllBtn = document.getElementById('expandAllBtn');
const searchInput = document.getElementById('searchInput');
const outputPreview = document.getElementById('outputPreview');
const outputStats = document.getElementById('outputStats');
const copyBtn = document.getElementById('copyBtn');
const downloadBtn = document.getElementById('downloadBtn');
const loadingOverlay = document.getElementById('loadingOverlay');

let docTree = null;
let allExpanded = true;

/**
 * Construye el árbol jerárquico a partir de FileList (webkitRelativePath)
 */
function buildDocTreeFromFiles(files) {
    const rootName = files[0].webkitRelativePath.split('/')[0] || 'proyecto';
    const root = {
        name: rootName,
        path: rootName,
        type: 'folder',
        checked: true,
        indeterminate: false,
        expanded: true,
        children: []
    };

    for (const file of files) {
        const parts = file.webkitRelativePath.split('/');
        let current = root;

        for (let i = 1; i < parts.length; i++) {
            const part = parts[i];
            const isFile = i === parts.length - 1;
            const currentPath = parts.slice(0, i + 1).join('/');

            let existing = current.children.find(c => c.name === part && c.type === (isFile ? 'file' : 'folder'));
            if (!existing) {
                existing = {
                    name: part,
                    path: currentPath,
                    type: isFile ? 'file' : 'folder',
                    fileObj: isFile ? file : null,
                    checked: true,
                    indeterminate: false,
                    expanded: true,
                    children: isFile ? null : []
                };
                current.children.push(existing);
            }
            current = existing;
        }
    }

    // Ordenar carpetas primero y luego archivos alfabéticamente
    function sortNode(node) {
        if (node.children) {
            node.children.sort((a, b) => {
                if (a.type !== b.type) return a.type === 'folder' ? -1 : 1;
                return a.name.localeCompare(b.name);
            });
            node.children.forEach(sortNode);
        }
    }
    sortNode(root);
    return root;
}

function countDocFiles(node) {
    if (!node) return { selected: 0, total: 0 };
    if (node.type === 'file') {
        return { selected: node.checked ? 1 : 0, total: 1 };
    }
    return (node.children || []).reduce((acc, child) => {
        const counts = countDocFiles(child);
        return { selected: acc.selected + counts.selected, total: acc.total + counts.total };
    }, { selected: 0, total: 0 });
}

function updateDocStats() {
    const { selected, total } = countDocFiles(docTree);
    selectionStats.textContent = `${selected} de ${total} archivos seleccionados`;
    generateBtn.disabled = !docTree;
}

folderInput.addEventListener('change', (e) => {
    const files = Array.from(e.target.files);
    if (!files.length) return;

    docTree = buildDocTreeFromFiles(files);
    allExpanded = true;
    emptyState.classList.add('hidden');
    workspace.classList.remove('hidden');
    outputPreview.value = '';
    outputStats.textContent = 'Presiona "Generar" para compilar los archivos';
    copyBtn.disabled = true;
    downloadBtn.disabled = true;

    renderInteractiveTree(docTree, treeContainer, updateDocStats, searchInput.value.trim().toLowerCase());
    updateDocStats();
    showToast(`Carpeta "${docTree.name}" cargada correctamente`, 'success');
});

selectAllBtn.addEventListener('click', () => {
    if (!docTree) return;
    toggleNodeSelection(docTree, true);
    renderInteractiveTree(docTree, treeContainer, updateDocStats, searchInput.value.trim().toLowerCase());
    updateDocStats();
});

deselectAllBtn.addEventListener('click', () => {
    if (!docTree) return;
    toggleNodeSelection(docTree, false);
    renderInteractiveTree(docTree, treeContainer, updateDocStats, searchInput.value.trim().toLowerCase());
    updateDocStats();
});

expandAllBtn.addEventListener('click', () => {
    if (!docTree) return;
    allExpanded = !allExpanded;
    function setExpand(node) {
        if (node.type === 'folder') {
            node.expanded = allExpanded;
            (node.children || []).forEach(setExpand);
        }
    }
    setExpand(docTree);
    renderInteractiveTree(docTree, treeContainer, updateDocStats, searchInput.value.trim().toLowerCase());
});

searchInput.addEventListener('input', () => {
    if (!docTree) return;
    renderInteractiveTree(docTree, treeContainer, updateDocStats, searchInput.value.trim().toLowerCase());
});

/**
 * Genera el árbol ASCII clásico con guías verticales (│   ) de 4 caracteres,
 * mostrando TODA la estructura (incluidos deseleccionados) y SIN barras '/'
 */
function generateAsciiTree(node, prefix = '', isRoot = true) {
    let result = '';
    if (isRoot) {
        result += `${node.name}\n`;
    }

    if (node.children && node.children.length > 0) {
        node.children.forEach((child, index) => {
            const isLast = index === node.children.length - 1;
            const connector = isLast ? '└── ' : '├── ';
            result += `${prefix}${connector}${child.name}\n`;

            if (child.type === 'folder' && child.children && child.children.length > 0) {
                const childPrefix = prefix + (isLast ? '    ' : '│   ');
                result += generateAsciiTree(child, childPrefix, false);
            }
        });
    }
    return result;
}

function getSelectedFileNodes(node, list = []) {
    if (node.type === 'file' && node.checked) {
        list.push(node);
    } else if (node.children) {
        node.children.forEach(child => getSelectedFileNodes(child, list));
    }
    return list;
}

generateBtn.addEventListener('click', async () => {
    if (!docTree) return;

    loadingOverlay.classList.remove('hidden');

    try {
        let finalOutput = generateAsciiTree(docTree);
        const selectedFiles = getSelectedFileNodes(docTree);

        for (const fileNode of selectedFiles) {
            let content = '';
            try {
                content = await fileNode.fileObj.text();
            } catch (err) {
                content = '[No se pudo leer el contenido de este archivo]';
            }

            // Tres saltos de línea antes de cada bloque separador
            finalOutput += `\n\n\n===========================================================\n`;
            finalOutput += `${fileNode.path}\n`;
            finalOutput += `===========================================================\n`;
            finalOutput += `${content}`;
        }

        outputPreview.value = finalOutput;
        outputStats.textContent = `${selectedFiles.length} archivos compilados • ${finalOutput.length.toLocaleString()} caracteres`;
        copyBtn.disabled = false;
        downloadBtn.disabled = false;
        showToast('Documento generado con éxito', 'success');
    } catch (error) {
        console.error(error);
        showToast('Ocurrió un error al generar el documento', 'error');
    } finally {
        loadingOverlay.classList.add('hidden');
    }
});

copyBtn.addEventListener('click', () => {
    if (!outputPreview.value) return;
    outputPreview.select();
    document.execCommand('copy');
    showToast('Contenido copiado al portapapeles', 'success');
});

downloadBtn.addEventListener('click', () => {
    if (!outputPreview.value || !docTree) return;
    const blob = new Blob([outputPreview.value], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${docTree.name}_estructura.txt`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast(`Descargando ${docTree.name}_estructura.txt`, 'success');
});

// =====================================================================
// PESTAÑA 2: GENERAR PROYECTO (DESDE ÁRBOL ASCII A ZIP)
// =====================================================================
const genTreeInput = document.getElementById('genTreeInput');
const genSampleBtn = document.getElementById('genSampleBtn');
const genParseBtn = document.getElementById('genParseBtn');
const genDownloadZipBtn = document.getElementById('genDownloadZipBtn');
const genTreeContainer = document.getElementById('genTreeContainer');
const genSelectionStats = document.getElementById('genSelectionStats');
const genSelectAllBtn = document.getElementById('genSelectAllBtn');
const genDeselectAllBtn = document.getElementById('genDeselectAllBtn');

let parsedGenTree = null;

genSampleBtn.addEventListener('click', () => {
    genTreeInput.value = `mi-proyecto-web
├── assets
│   ├── css
│   │   └── styles.css
│   └── js
│       └── app.js
├── components
│   └── navbar.html
├── index.html
└── README.md`;
    showToast('Ejemplo cargado en el editor', 'info');
});

/**
 * Parsea un árbol de texto ASCII (con ├──, └──, │ o indentación de espacios)
 */
function parseAsciiTreeText(rawText) {
    const lines = rawText
        .split(/\r?\n/)
        .map(l => l.replace(/\s+$/, ''))
        .filter(l => l.trim().length > 0);

    if (lines.length === 0) return null;

    const rootName = lines[0].replace(/^[├└│─\s]+/, '').replace(/\/+$/, '').trim() || 'proyecto';
    const root = {
        name: rootName,
        type: 'folder',
        checked: true,
        indeterminate: false,
        expanded: true,
        children: []
    };

    const stack = [{ depth: -1, node: root }];

    for (let i = 1; i < lines.length; i++) {
        const line = lines[i];
        const match = line.match(/^([│\s├└─]*)(.+)$/);
        if (!match) continue;

        const prefix = match[1];
        let cleanName = match[2].trim();
        if (!cleanName) continue;

        const explicitFolder = cleanName.endsWith('/');
        cleanName = cleanName.replace(/\/+$/, '');

        // Calcular nivel de profundidad aproximado (4 caracteres = 1 nivel)
        const depth = Math.floor(prefix.length / 4);

        while (stack.length > 1 && stack[stack.length - 1].depth >= depth) {
            stack.pop();
        }

        const parent = stack[stack.length - 1].node;
        parent.type = 'folder';
        if (!parent.children) parent.children = [];

        const hasExtension = /\.[a-zA-Z0-9]{1,10}$/.test(cleanName);
        const nodeType = (!explicitFolder && hasExtension) ? 'file' : 'folder';

        const newNode = {
            name: cleanName,
            type: nodeType,
            checked: true,
            indeterminate: false,
            expanded: true,
            children: nodeType === 'folder' ? [] : null
        };

        parent.children.push(newNode);
        if (nodeType === 'folder') {
            stack.push({ depth, node: newNode });
        }
    }

    return root;
}

function countGenSelected(node) {
    if (!node) return { files: 0, folders: 0 };
    if (node.type === 'file') {
        return { files: node.checked ? 1 : 0, folders: 0 };
    }
    let files = 0;
    let folders = node.checked ? 1 : 0;
    (node.children || []).forEach(child => {
        const res = countGenSelected(child);
        files += res.files;
        folders += res.folders;
    });
    return { files, folders };
}

function updateGenStats() {
    if (!parsedGenTree) return;
    const { files, folders } = countGenSelected(parsedGenTree);
    genSelectionStats.textContent = `${folders} carpetas y ${files} archivos seleccionados`;
    genDownloadZipBtn.disabled = (files === 0 && folders === 0);
}

genParseBtn.addEventListener('click', () => {
    const text = genTreeInput.value.trim();
    if (!text) {
        showToast('Pega primero un árbol de rutas en el cuadro de texto', 'warning');
        return;
    }

    parsedGenTree = parseAsciiTreeText(text);
    if (!parsedGenTree) {
        showToast('No se pudo interpretar el árbol de rutas', 'error');
        return;
    }

    genSelectAllBtn.disabled = false;
    genDeselectAllBtn.disabled = false;

    renderInteractiveTree(parsedGenTree, genTreeContainer, updateGenStats);
    updateGenStats();
    showToast('Esquema generado correctamente', 'success');
});

genSelectAllBtn.addEventListener('click', () => {
    if (!parsedGenTree) return;
    toggleNodeSelection(parsedGenTree, true);
    renderInteractiveTree(parsedGenTree, genTreeContainer, updateGenStats);
    updateGenStats();
});

genDeselectAllBtn.addEventListener('click', () => {
    if (!parsedGenTree) return;
    toggleNodeSelection(parsedGenTree, false);
    renderInteractiveTree(parsedGenTree, genTreeContainer, updateGenStats);
    updateGenStats();
});

/**
 * Devuelve contenido inicial válido y sustancioso según la extensión del archivo.
 * Esto evita que Windows Defender / SmartScreen elimine archivos pequeños o con solo
 * una línea de comentario al extraer un ZIP descargado desde el navegador.
 */
function getDefaultFileContent(fileName) {
    const ext = fileName.includes('.') ? fileName.split('.').pop().toLowerCase() : '';
    const baseName = fileName.replace(/\.[^/.]+$/, '');

    // Imagen PNG válida de 8x8 píxeles (evita falsos positivos heurísticos en imágenes)
    const validPngBytes = new Uint8Array([
        0x89, 0x50, 0x4E, 0x47, 0x0D, 0x0A, 0x1A, 0x0A, 0x00, 0x00, 0x00, 0x0D,
        0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x08, 0x00, 0x00, 0x00, 0x08,
        0x08, 0x02, 0x00, 0x00, 0x00, 0x4B, 0x6D, 0x29, 0xDE, 0x00, 0x00, 0x00,
        0x17, 0x49, 0x44, 0x41, 0x54, 0x78, 0x9C, 0x63, 0x60, 0x18, 0x05, 0xA3,
        0x60, 0x14, 0x8C, 0x82, 0x51, 0x30, 0x0A, 0x46, 0xC1, 0x28, 0x18, 0x05,
        0x00, 0x07, 0x88, 0x00, 0x01, 0x2F, 0x0B, 0x3D, 0x52, 0x00, 0x00, 0x00,
        0x00, 0x49, 0x45, 0x4E, 0x44, 0xAE, 0x42, 0x60, 0x82
    ]);

    switch (ext) {
        case 'html':
        case 'htm':
            return `<!DOCTYPE html>\n<html lang="es">\n<head>\n    <meta charset="UTF-8">\n    <meta name="viewport" content="width=device-width, initial-scale=1.0">\n    <title>${baseName}</title>\n</head>\n<body>\n    <main id="app">\n        <h1>${baseName}</h1>\n    </main>\n</body>\n</html>\n`;
        case 'css':
        case 'scss':
        case 'less':
            return `/* ==========================================================================\n   Estilos principales: ${fileName}\n   ========================================================================== */\n\n:root {\n    --primary-color: #4f46e5;\n    --background-color: #ffffff;\n    --text-color: #1e293b;\n}\n\n* {\n    box-sizing: border-box;\n    margin: 0;\n    padding: 0;\n}\n\nbody {\n    font-family: system-ui, -apple-system, sans-serif;\n    background-color: var(--background-color);\n    color: var(--text-color);\n    line-height: 1.5;\n}\n`;
        case 'js':
        case 'mjs':
        case 'cjs':
            return `/**\n * Módulo JavaScript: ${fileName}\n * Inicialización base del componente o aplicación.\n */\n\n'use strict';\n\nfunction initApp() {\n    const appState = {\n        module: '${baseName}',\n        initialized: true,\n        timestamp: new Date().toISOString()\n    };\n    return appState;\n}\n\ndocument.addEventListener('DOMContentLoaded', () => {\n    initApp();\n});\n`;
        case 'ts':
        case 'tsx':
            return `/**\n * Módulo TypeScript: ${fileName}\n */\n\nexport interface AppConfig {\n    moduleName: string;\n    version: string;\n    active: boolean;\n}\n\nexport const defaultConfig: AppConfig = {\n    moduleName: '${baseName}',\n    version: '1.0.0',\n    active: true\n};\n`;
        case 'jsx':
            return `import React from 'react';\n\nexport function ${baseName.replace(/[^a-zA-Z0-9]/g, '') || 'Component'}() {\n    return (\n        <div className="container">\n            <h2>${baseName}</h2>\n        </div>\n    );\n}\n\nexport default ${baseName.replace(/[^a-zA-Z0-9]/g, '') || 'Component'};\n`;
        case 'json':
            return `{\n    "name": "${baseName}",\n    "version": "1.0.0",\n    "description": "Archivo de configuración ${fileName}",\n    "private": true\n}\n`;
        case 'md':
            return `# ${baseName}\n\nDocumentación inicial del archivo \`${fileName}\`.\n\n## Descripción\n\nAgrega aquí los detalles de implementación y uso.\n`;
        case 'py':
            return `# -*- coding: utf-8 -*-\n"""Módulo Python: ${fileName}."""\n\n\ndef main() -> None:\n    """Punto de entrada principal del módulo."""\n    module_name = "${baseName}"\n    print(f"Módulo {module_name} cargado correctamente.")\n\n\nif __name__ == "__main__":\n    main()\n`;
        case 'php':
            return `<?php\ndeclare(strict_types=1);\n\n/**\n * Archivo PHP: ${fileName}\n */\n\nfunction initModule(): array\n{\n    return [\n        'module' => '${baseName}',\n        'status' => 'ready',\n    ];\n}\n`;
        case 'java':
        case 'cs':
            return `// Archivo fuente: ${fileName}\n\npublic class ${baseName.replace(/[^a-zA-Z0-9]/g, '') || 'MainModule'} {\n    public static void main(String[] args) {\n        // Punto de entrada\n    }\n}\n`;
        case 'c':
        case 'cpp':
        case 'go':
        case 'rs':
            return `// Archivo fuente: ${fileName}\n// Estructura inicial del módulo ${baseName}\n`;
        case 'sql':
            return `-- Script SQL: ${fileName}\n-- Definición inicial de consultas o esquemas\n\nSELECT 1 AS status;\n`;
        case 'yml':
        case 'yaml':
            return `# Archivo de configuración: ${fileName}\napp:\n  name: "${baseName}"\n  version: "1.0.0"\n  environment: "development"\n`;
        case 'xml':
            return `<?xml version="1.0" encoding="UTF-8"?>\n<configuration>\n    <module name="${baseName}" version="1.0.0" />\n</configuration>\n`;
        case 'svg':
            return `<svg xmlns="http://www.w3.org/2000/svg" width="64" height="64" viewBox="0 0 64 64">\n    <rect width="64" height="64" rx="12" fill="#4f46e5" />\n    <circle cx="32" cy="32" r="14" fill="#ffffff" />\n</svg>\n`;
        case 'png':
        case 'jpg':
        case 'jpeg':
        case 'gif':
        case 'webp':
        case 'ico':
            return validPngBytes;
        default:
            return `============================================================\nArchivo: ${fileName}\nProyecto generado automáticamente\n============================================================\n`;
    }
}

/**
 * Genera y descarga el archivo ZIP con todas las carpetas y archivos seleccionados
 */
genDownloadZipBtn.addEventListener('click', async () => {
    if (!parsedGenTree) return;

    try {
        const zip = new JSZip();
        const currentDate = new Date();

        function addNodeToZip(node, currentZipFolder) {
            if (!node.checked && !node.indeterminate) return;

            if (node.type === 'folder') {
                const folderRef = currentZipFolder.folder(node.name);
                if (node.children) {
                    node.children.forEach(child => addNodeToZip(child, folderRef));
                }
            } else if (node.type === 'file' && node.checked) {
                const content = getDefaultFileContent(node.name);
                currentZipFolder.file(node.name, content, {
                    date: currentDate,
                    createFolders: true
                });
            }
        }

        addNodeToZip(parsedGenTree, zip);

        // Usar STORE (sin compresión) mejora la compatibilidad con el extractor nativo de Windows
        // y evita falsos positivos heurísticos de Windows Defender
        const blob = await zip.generateAsync({
            type: 'blob',
            compression: 'STORE',
            platform: 'DOS'
        });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `${parsedGenTree.name}.zip`;
        document.body.appendChild(a);
        a.click();
        document.body.removeChild(a);
        URL.revokeObjectURL(url);

        showToast(`Descargando ${parsedGenTree.name}.zip`, 'success');
    } catch (error) {
        console.error(error);
        showToast('Error al generar el archivo ZIP', 'error');
    }
});