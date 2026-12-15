const tabs = document.querySelectorAll('.account-tabs [role="tab"]');

//navigation between tabs; hides non selected tabs
function selectTab(selectedTab) {
    for (const tab of tabs) {
        const isSelected = tab === selectedTab;
        tab.setAttribute('aria-selected', String(isSelected));
        document.getElementById(tab.getAttribute('aria-controls')).hidden = !isSelected;
    }
    if (window.location.hash === '#tab-planned-trails') {
        const plannedTab = document.getElementById('tab-planned-trails');
        if (plannedTab) selectTab(plannedTab);
}
}

for (const tab of tabs) {
    tab.addEventListener('click', () => selectTab(tab));
}


/** viewProfile*/

const followButton = document.getElementById('follow-button');

/** follow button interactions; follow and unfollow, updates the target's followers count */
if (followButton) {
    const followerCount = document.getElementById('followers-count');
    const followError = document.getElementById('follow-error');

    followButton.addEventListener('click', async () => {
        followButton.disabled = true;
        followError.textContent = '';;

        try {
            const response = await fetch(followButton.dataset.url, {
                method: 'POST',
                body: new URLSearchParams({action: followButton.value})
            });
            const result = await response.json();

            if (!response.ok) {
                followError.textContent = result.error;
                return;
            }

            followButton.textContent = result.isFollower ? 'Unfollow' : 'Follow';
            followButton.value = result.isFollower ? 'unfollow' : 'follow';
            followerCount.textContent = String(result.followers.length);
        } catch {
            followError.textContent = 'An error occured and the request failed. Try again.';
        } finally {
            followButton.disabled = false;
        }
        
    });

}

/** onclick pop up windows for follower and following buttons on users profiles */

const socialButtons = document.querySelectorAll('[data-connection-dialog]')

for (const button of socialButtons) {
    const dialog = document.getElementById(button.dataset.connectionDialog);
    const list = dialog.querySelector('ul');
    const status = dialog.querySelector('[role="status"]');

    button.addEventListener('click', async () => {
        list.hidden = true;
        dialog.showModal();

        const response = await fetch(button.dataset.listUrl, { cache: 'no-store' });
        const users = await response.json();

        list.replaceChildren();
        for (const user of users) {
            const item = document.createElement('li');
            const link = document.createElement('a');

            link.href= `/user/profile/${user.id}`;
            link.textContent = user.username;
            
            item.append(link);
            list.append(item);
        }

        list.hidden = users.length === 0;
        status.textContent = users.length === 0 ? status.dataset.emptyMessage : '';
    });
}