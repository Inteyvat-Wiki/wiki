/** Scene labels and descriptions are already plain text, not catalogue HTML. */
export function map_popup(label: string, description: string, record?: { label: string; open: () => void }) {
    const popup = document.createElement('div');
    if (label) {
        const title = document.createElement('strong');
        title.textContent = label; title.className = 'map-popup-title'; popup.append(title);
    }
    if (description) {
        const paragraph = document.createElement('p');
        paragraph.textContent = description; paragraph.className = 'marker-description'; popup.append(paragraph);
    }
    if (record) {
        const button = document.createElement('button');
        button.textContent = record.label; button.className = 'record-link';
        button.addEventListener('click', record.open); popup.append(button);
    }
    return popup;
}
