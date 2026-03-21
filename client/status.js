// client/status.js
// Manager for 24-hr disappearing Stories (Statuses)

window.StatusManager = (() => {
  let statusGroups = [];
  let currentGroupIndex = 0;
  let currentStatusIndex = 0;
  let storyTimer = null;
  const STORY_DURATION = 5000; // 5 seconds per image status

  // ── Render Status Tab List ──────────────────────────────────────────────
  async function renderList() {
    const list = document.getElementById('statusList');
    if (!list) return;
    list.innerHTML = '<div style="padding:20px;text-align:center;color:var(--cyan);">Loading updates...</div>';

    try {
      const res = await window.API.getStatuses();
      const data = await res.json();
      if (!data.success) throw new Error(data.message);
      
      statusGroups = data.groups || [];
      list.innerHTML = '';

      // My Status Row
      const meId = window.currentUser.id || window.currentUser._id;
      const myGroup = statusGroups.find(g => g.user._id === meId || g.user.id === meId);
      const hasMyStatus = myGroup && myGroup.statuses.length > 0;
      
      const myItem = document.createElement('div');
      myItem.className = 'chat-item';
      myItem.style.borderBottom = '8px solid var(--navy-3)';
      const myAv = window.createAvatar(window.currentUser, 'md');
      myAv.style.position = 'relative';
      
      if (hasMyStatus) {
         myAv.style.border = '2px solid var(--cyan)';
      } else {
         const plus = document.createElement('div');
         plus.style.cssText = 'position:absolute;bottom:-2px;right:-2px;width:18px;height:18px;background:var(--cyan);color:#fff;border-radius:50%;display:flex;align-items:center;justify-content:center;font-size:14px;border:2px solid var(--navy-2);';
         plus.innerHTML = '+';
         myAv.appendChild(plus);
      }
      
      myItem.innerHTML = `<div class="chat-item-avatar"></div>
        <div class="chat-item-info">
          <div class="chat-item-top"><span class="chat-item-name">My Status</span></div>
          <div class="chat-item-bottom"><span class="chat-item-preview">${hasMyStatus ? 'Tap to view your updates' : 'Tap to add status update'}</span></div>
        </div>`;
      myItem.querySelector('.chat-item-avatar').appendChild(myAv);
      
      myItem.addEventListener('click', () => {
         if (hasMyStatus) openStoryViewer(statusGroups.indexOf(myGroup));
         else openUploadModal();
      });
      list.appendChild(myItem);

      // Section Label
      const label = document.createElement('div');
      label.style.cssText = 'padding:12px 16px 4px;font-size:12px;font-weight:700;color:var(--muted);text-transform:uppercase;';
      label.textContent = 'Recent updates';
      list.appendChild(label);

      // Friends' Statuses
      const others = statusGroups.filter(g => g.user._id !== meId && g.user.id !== meId && g.statuses.length > 0);
      
      if (others.length === 0) {
         list.innerHTML += `<div style="padding:20px;text-align:center;color:var(--muted);font-size:13px;">No recent updates</div>`;
      } else {
         others.forEach(group => {
            const item = document.createElement('div');
            item.className = 'chat-item';
            item.style.borderBottom = '1px solid var(--border)';
            
            const av = window.createAvatar(group.user, 'md');
            // Check if all are viewed
            const allViewed = group.statuses.every(s => s.viewers.includes(meId));
            av.style.border = `2px solid ${allViewed ? 'var(--muted)' : 'var(--cyan)'}`;
            
            const lastStat = group.statuses[group.statuses.length - 1];
            
            item.innerHTML = `<div class="chat-item-avatar"></div>
              <div class="chat-item-info">
                <div class="chat-item-top"><span class="chat-item-name">${window.esc(group.user.name)}</span></div>
                <div class="chat-item-bottom"><span class="chat-item-preview">${window.fmtTime(lastStat.createdAt)}</span></div>
              </div>`;
            item.querySelector('.chat-item-avatar').appendChild(av);
            
            item.addEventListener('click', () => openStoryViewer(statusGroups.indexOf(group)));
            list.appendChild(item);
         });
      }
    } catch(err) {
      list.innerHTML = `<div style="padding:20px;text-align:center;color:red;">Failed to load.</div>`;
    }
  }

  // ── Upload UI ───────────────────────────────────────────────────────────
  function openUploadModal() {
    document.getElementById('statusUploadModal').classList.add('open');
    document.getElementById('statusMediaInput').value = '';
    document.getElementById('statusCaptionInput').value = '';
    document.getElementById('statusUploadBtn').disabled = true;
    document.getElementById('statusPromptText').classList.remove('hidden');
    document.getElementById('statusImgPreview').classList.add('hidden');
    document.getElementById('statusVidPreview').classList.add('hidden');
    document.getElementById('statusVidPreview').pause();
  }

  function attachUploadEvents() {
    const cancelBtn = document.getElementById('statusCancelBtn');
    if (cancelBtn) cancelBtn.addEventListener('click', () => {
       document.getElementById('statusUploadModal').classList.remove('open');
       document.getElementById('statusVidPreview').pause();
    });

    const fileInput = document.getElementById('statusMediaInput');
    if (fileInput) {
      fileInput.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (!file) {
          document.getElementById('statusUploadBtn').disabled = true;
          return;
        }
        document.getElementById('statusUploadBtn').disabled = false;
        document.getElementById('statusPromptText').classList.add('hidden');
        
        const url = URL.createObjectURL(file);
        if (file.type.startsWith('video/')) {
          const vid = document.getElementById('statusVidPreview');
          vid.src = url;
          vid.classList.remove('hidden');
          document.getElementById('statusImgPreview').classList.add('hidden');
        } else {
          const img = document.getElementById('statusImgPreview');
          img.src = url;
          img.classList.remove('hidden');
          document.getElementById('statusVidPreview').classList.add('hidden');
          document.getElementById('statusVidPreview').pause();
        }
      });
    }

    const uploadBtn = document.getElementById('statusUploadBtn');
    if (uploadBtn) {
      uploadBtn.addEventListener('click', async () => {
        const file = document.getElementById('statusMediaInput').files[0];
        if (!file) return;
        
        uploadBtn.disabled = true;
        uploadBtn.textContent = 'Uploading...';
        
        const fd = new FormData();
        fd.append('media', file);
        fd.append('caption', document.getElementById('statusCaptionInput').value.trim());

        try {
          const res = await window.API.uploadStatus(fd);
          const data = await res.json();
          if (data.success) {
            window.showToast('Status updated!');
            document.getElementById('statusUploadModal').classList.remove('open');
            renderList(); // Refresh list
          } else {
            window.showToast(data.message || 'Upload failed');
          }
        } catch (e) {
          window.showToast('Upload failed due to network error');
        }
        
        uploadBtn.textContent = 'Status Upload';
        uploadBtn.disabled = false;
      });
    }
  }

  // ── Story Viewer Logic ──────────────────────────────────────────────────
  function openStoryViewer(groupIndex) {
    if (groupIndex < 0 || groupIndex >= statusGroups.length) return;
    
    currentGroupIndex = groupIndex;
    const group = statusGroups[groupIndex];
    if (!group || !group.statuses.length) return;

    // Find first unread status in group, or start at 0
    const meId = window.currentUser.id || window.currentUser._id;
    let startIdx = group.statuses.findIndex(s => !s.viewers.includes(meId));
    if (startIdx === -1) startIdx = 0; // all read, start from beginning
    
    currentStatusIndex = startIdx;
    
    document.getElementById('storyViewer').classList.remove('hidden');
    renderStory();
  }

  function renderStory() {
    clearTimeout(storyTimer);
    
    const group = statusGroups[currentGroupIndex];
    if (!group) return closeStoryViewer();
    const status = group.statuses[currentStatusIndex];
    if (!status) return goToNextGroup();

    // Mark viewed if not me
    const meId = window.currentUser.id || window.currentUser._id;
    const isMe = group.user._id === meId || group.user.id === meId;
    if (!isMe && !status.viewers.includes(meId)) {
       window.API.viewStatus(status._id).catch(()=>{});
       status.viewers.push(meId);
    }

    // Header
    const avTarget = document.getElementById('storyUserAvatar');
    avTarget.innerHTML = '';
    avTarget.appendChild(window.createAvatar(group.user, 'sm'));
    document.getElementById('storyUserName').textContent = isMe ? 'My Status' : group.user.name;
    document.getElementById('storyTime').textContent = window.fmtTime(status.createdAt);
    
    // Caption
    const capEl = document.getElementById('storyCaption');
    if (status.caption) {
      capEl.textContent = status.caption;
      capEl.classList.remove('hidden');
    } else {
      capEl.classList.add('hidden');
    }

    // Media
    const img = document.getElementById('storyImage');
    const vid = document.getElementById('storyVideo');
    img.classList.add('hidden');
    vid.classList.add('hidden');
    vid.pause();

    if (status.mediaType === 'video') {
      vid.src = status.mediaUrl;
      vid.classList.remove('hidden');
      vid.play().catch(()=>{});
      vid.onended = () => goToNextStatus();
    } else {
      img.src = status.mediaUrl;
      img.classList.remove('hidden');
      storyTimer = setTimeout(goToNextStatus, STORY_DURATION);
    }

    renderProgressBars(group.statuses.length, currentStatusIndex);
  }

  function renderProgressBars(total, current) {
    const container = document.getElementById('storyProgressContainer');
    container.innerHTML = '';
    for (let i = 0; i < total; i++) {
      const bar = document.createElement('div');
      bar.style.flex = '1';
      bar.style.background = 'rgba(255,255,255,0.3)';
      bar.style.borderRadius = '2px';
      bar.style.overflow = 'hidden';

      const fill = document.createElement('div');
      fill.style.height = '100%';
      fill.style.background = '#fff';

      if (i < current) {
        fill.style.width = '100%'; // Past stories filled
      } else if (i === current) {
        fill.style.width = '0%';
        fill.style.transition = `width ${STORY_DURATION}ms linear`; // Animate css
        setTimeout(() => fill.style.width = '100%', 50); // Start transition
      } else {
        fill.style.width = '0%';
      }
      
      bar.appendChild(fill);
      container.appendChild(bar);
    }
  }

  function goToNextStatus() {
    const group = statusGroups[currentGroupIndex];
    if (currentStatusIndex < group.statuses.length - 1) {
      currentStatusIndex++;
      renderStory();
    } else {
      goToNextGroup();
    }
  }

  function goToPrevStatus() {
    if (currentStatusIndex > 0) {
      currentStatusIndex--;
      renderStory();
    } else {
      goToPrevGroup();
    }
  }

  function goToNextGroup() {
    if (currentGroupIndex < statusGroups.length - 1) {
      currentGroupIndex++;
      currentStatusIndex = 0;
      renderStory();
    } else {
      closeStoryViewer();
      renderList(); // Refresh borders
    }
  }

  function goToPrevGroup() {
    if (currentGroupIndex > 0) {
      currentGroupIndex--;
      const prevGroup = statusGroups[currentGroupIndex];
      currentStatusIndex = prevGroup.statuses.length - 1;
      renderStory();
    } else {
      currentStatusIndex = 0;
      renderStory();
    }
  }

  function closeStoryViewer() {
    clearTimeout(storyTimer);
    document.getElementById('storyVideo').pause();
    document.getElementById('storyViewer').classList.add('hidden');
  }

  function attachStoryEvents() {
    document.getElementById('closeStoryBtn')?.addEventListener('click', closeStoryViewer);
    document.getElementById('storyPrevZone')?.addEventListener('click', goToPrevStatus);
    document.getElementById('storyNextZone')?.addEventListener('click', goToNextStatus);
  }

  // ── Init ────────────────────────────────────────────────────────────────
  function init() {
    // Only bind dom events if elements exist (e.g. index.html)
    if (document.getElementById('statusUploadModal')) {
       attachUploadEvents();
       attachStoryEvents();
    }
  }

  document.addEventListener('DOMContentLoaded', init); // Just in case
  setTimeout(init, 100); // Also run directly in case deferred load

  return {
    renderList
  };
})();
