const tabs = document.querySelectorAll('.account-tabs [role="tab"]');

//navigation between tabs; hides non selected tabs
function selectTab(selectedTab) {
    for (const tab of tabs) {
        const isSelected = tab === selectedTab;
        tab.setAttribute('aria-selected', String(isSelected));
        document.getElementById(tab.getAttribute('aria-controls')).hidden = !isSelected;
    }
}

for (const tab of tabs) {
    tab.addEventListener('click', () => selectTab(tab));
}