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


/** viewProfile*/

const followButton = document.getElementById('follow-button');

if (followButton) {
    const followerCount = document.getElementById('follower-count');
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
            followerCount.textContent = String(result.followers);
        } catch {
            followError.textContent = 'An error occured and the request failed. Try again.';
        } finally {
            followButton.disabled = false;
        }
        
    });

}