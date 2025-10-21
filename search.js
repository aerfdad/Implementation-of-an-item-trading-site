const searchInput = document.getElementById("searchInput");
const suggestionsBox = document.getElementById("suggestions");
let searchTimeout = null; 

const performSearch = async (query) => {
    suggestionsBox.innerHTML = ""; 

    if (!query) {
        suggestionsBox.style.display = "none";
        return;
    }

    try {
        const res = await fetch(`/search?q=${encodeURIComponent(query)}`);
        const items = await res.json();

        if (items.length === 0) {
            suggestionsBox.style.display = "none";
            return;
        }

        items.forEach(item => {
            const div = document.createElement("div");
            div.classList.add("suggestion-item");

            div.innerHTML = `
                <img src="${item.image_path}" alt="${item.name}" width="32" height="32">
                <span>${item.name}</span>
            `;

            div.addEventListener("click", (e) => { 
                e.preventDefault(); 
                e.stopPropagation(); 

                searchInput.value = item.name;
                suggestionsBox.style.display = "none";

                window.location.href = `item_upload_detail.html?id=${item.id}`;
            });

            suggestionsBox.appendChild(div);
        });

        suggestionsBox.style.display = "block";

    } catch (err) {
        console.error("검색 API 호출 실패:", err);
        suggestionsBox.style.display = "none";
    }
};


searchInput.addEventListener("input", () => {
    const query = searchInput.value.trim();

    if (searchTimeout) {
        clearTimeout(searchTimeout);
    }

    searchTimeout = setTimeout(() => {
        performSearch(query);
    }, 200);
});

document.body.addEventListener("click", (e) => {
    if (!e.target.closest(".search-container")) {
        suggestionsBox.style.display = "none";
    }
});