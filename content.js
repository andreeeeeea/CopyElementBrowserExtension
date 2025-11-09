let isSelecting = false;
let lastHighlighted = null;

chrome.runtime.onMessage.addListener(function(request, sender, sendResponse) {
    if(request.action === "startSelection") {
        startElementSelection();
    }
});

function getDeepestElement(x, y){
    let element = document.elementFromPoint(x, y);

    while(element && element.shadowRoot){
        const shadowElement = element.shadowRoot.elementFromPoint(x, y);
        if(!shadowElement || shadowElement === element) break;
        element = shadowElement;
    }

    return element;
}

function startElementSelection() {
    isSelecting = true;
    document.body.style.cursor = "crosshair";
    document.addEventListener("mouseover", highlightElement, true);
    document.addEventListener("click", selectElement, true);
}

function highlightElement(event) {
    if(!isSelecting) return;

    if(lastHighlighted) {
        lastHighlighted.style.outline = "";
    }
    const deepElement = getDeepestElement(event.clientX, event.clientY);
    if(deepElement){
        deepElement.style.outline = "2px solid #454ba0";
        lastHighlighted = deepElement;
    }

}

function stopSelection() {
    isSelecting = false;
    document.body.style.cursor = "";
    document.removeEventListener("mouseover", highlightElement, true);
    document.removeEventListener("click", selectElement, true);

    if(lastHighlighted){
        lastHighlighted.style.outline = "";
        lastHighlighted = null;
    }
}

function showNotification(message) {
    const notif = document.createElement("div");
    notif.textContent = message;
    notif.style.cssText = `
        position: fixed;
        top: 20px;
        right: 20px;
        background: #4CAF50;;
        color: white;
        padding: 15px 20px;
        border-radius: 4px;
        z-index: 999999;
        font-family: Arial, sans-serif;
        font-size: 14px;
        box-shadow: 0 2px 5px rgba(0,0,0,0.2);
        `;
    document.body.appendChild(notif);
    setTimeout(() => {
        notif.remove();
      }, 3000);
}


function getAllComputedStyles(element) {
    const styles = window.getComputedStyle(element);
    let cssText = '';

    const coreProps = [
        'display', 'position', 'top', 'right', 'bottom', 'left',
        'width', 'height', 'min-width', 'min-height', 'max-width', 'max-height',
        'margin', 'padding', 'box-sizing'
    ];

    const tailwindProps = [
        'float', 'clear', 'object-fit', 'object-position',
        'inset',
        'aspect-ratio',
        'columns', 'column-gap', 'row-gap',
        'place-content', 'place-items', 'place-self',
        'justify-items', 'justify-self',
        'align-content', 'align-self',
        'order',
        'grid-column', 'grid-row', 'grid-auto-flow', 'grid-auto-columns', 'grid-auto-rows',
        'flex-grow', 'flex-shrink', 'flex-basis',
        'table-layout', 'border-collapse', 'border-spacing',
        'text-overflow', 'text-indent', 'vertical-align',
        'list-style', 'list-style-type', 'list-style-position',
        'appearance', 'resize', 'scroll-behavior', 'scroll-margin', 'scroll-padding',
        'touch-action', 'user-select', 'will-change'
    ];

    const layoutProps = [
        'flex', 'flex-direction', 'flex-wrap', 'justify-content', 'align-items', 'gap',
        'grid-template-columns', 'grid-template-rows', 'grid-gap'
    ];

    const visualProps = [
        'font-family', 'font-size', 'font-weight', 'font-style', 'line-height',
        'text-align', 'text-decoration', 'text-transform', 'letter-spacing',
        'color',
        'background', 'background-color', 'background-image', 'background-size',
        'background-position', 'background-repeat',
        'border', 'border-radius', 'box-shadow', 'opacity',
        'overflow', 'cursor', 'z-index', 'transform', 'transition'
    ];
    const svgProps = [
          'fill', 'stroke', 'stroke-width', 'stroke-linecap', 'stroke-linejoin',
          'stroke-dasharray', 'stroke-dashoffset', 'stroke-opacity', 'fill-opacity',
          'fill-rule', 'clip-rule', 'vector-effect'
      ];

    const allProps = [...coreProps, ...tailwindProps, ...layoutProps, ...visualProps, ...svgProps];

    allProps.forEach(prop => {
        const value = styles.getPropertyValue(prop);
        if (value &&
            value !== 'none' &&
            value !== 'rgba(0, 0, 0, 0)' &&
            value !== 'transparent' &&
            value !== 'normal') {
            cssText += `  ${prop}: ${value};\n`;
        }
    });

    return cssText;
}

function shouldCaptureParent(element) {
    const parent = element.parentElement;
    if(!parent || parent === document.body || parent === document.documentElement){
        return false;
    }
    
    if(parent.tagName.includes("-")){
        return true;    
    }

    const parentClasses = parent.className || "";
    const parentStyles = window.getComputedStyle(parent);

    if(parentClasses.includes("shadow") || parentClasses.includes("group") || parentClasses.includes("wrapper") || parentClasses.includes("Container")){
        return true;
    }
    if(parentStyles.position === "relative" || parentStyles.position === "absolute"){
        const hasBackground = parentStyles.backgroundColor != "rgba(0, 0, 0, 0)" && parentStyles.backgroundColor != "transparent";
        const hasBorder = parentStyles.borderWidth && parentStyles.borderWidth !== "0px";

        if(hasBackground || hasBorder){
            return true;
        }
    }

    const parentRect = parent.getBoundingClientRect();
    if(parentRect.width < 500 && parentRect.height < 200) {
        const childCount = parent.children.length;
        if(childCount <= 3){
            return true;
        }
    }
    return false;
}

function selectElementAndChildren(element) {
    const timestamp = Date.now();
    const styleMap = new Map();

    const allElements = [element, ...element.querySelectorAll("*")];
    allElements.forEach((el, index) => {
        const className = `copied-el-${timestamp}-${index}`;
        const styles = getAllComputedStyles(el);

        if(styles.trim()) {
            styleMap.set(el, {className, styles});
        }
    });

    const clonedElement = element.cloneNode(true);
    const clonedDescendants = [clonedElement, ...clonedElement.querySelectorAll("*")];

    clonedDescendants.forEach(el => {
        if(el.tagName === "A"){
            el.removeAttribute("href");
        }
        if(el.tagName === "FORM"){
            el.removeAttribute("action");
        }
    });

    clonedDescendants.forEach((clonedEl, index) => {
        const originalEl = allElements[index];
        const data = styleMap.get(originalEl);

        if(data){
            clonedEl.classList.add(data.className);
        }
    });

    let css = '';
    if(styleMap.size > 0){
        css = `<style>\n`;
        styleMap.forEach(({className, styles }) => {
            css += `.${className} {\n${styles}}\n\n`;
        });
        css += '</style>\n\n';
    }

    return css + clonedElement.outerHTML;
}


function selectElement(event){
    if(!isSelecting) return;

    event.preventDefault();
    event.stopPropagation();

    let element = getDeepestElement(event.clientX, event.clientY);
    if(!element) return;
    element.style.outline = "";

    if(shouldCaptureParent(element)) {
        element = element.parentElement;
    }

    const fullCode = selectElementAndChildren(element);

    navigator.clipboard.writeText(fullCode).then(() => {
        showNotification("Element copied to clipboard!");
    });

    stopSelection();
}