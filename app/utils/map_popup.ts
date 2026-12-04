/** Scene labels and descriptions are already plain text, not catalogue HTML. */
export function map_popup(label: string, description: string, actions: { label: string; open: () => void }[] = []) {
    const popup = document.createElement('div');
    if (label) {
        const title = document.createElement('strong');
        title.textContent = label; title.className = 'map-popup-title'; popup.append(title);
    }
    if (description) {
        const paragraph = document.createElement('p');
        paragraph.textContent = description; paragraph.className = 'marker-description'; popup.append(paragraph);
    }
    if (actions.length) {
        const links = document.createElement('div');
        links.className = 'map-popup-actions';
        for (const action of actions) {
            const button = document.createElement('button');
            button.type = 'button'; button.textContent = action.label; button.className = 'record-link';
            button.addEventListener('click', action.open); links.append(button);
        }
        popup.append(links);
    }
    return popup;
}
