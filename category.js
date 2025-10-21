document.querySelectorAll(".subcategory div").forEach(el => {
  el.addEventListener("click", async () => {
    const category = el.closest(".category-item").childNodes[0].nodeValue.trim();
    const subcategory = el.textContent.trim();

    const res = await fetch(`/items?category=${category}&subcategory=${subcategory}`);
    const items = await res.json();

    const container = document.getElementById("itemList");
    container.innerHTML = "";

    if (items.length === 0) {
      container.innerHTML = "<p>아이템이 없습니다.</p>";
      return;
    }

    items.forEach(item => {
      const a = document.createElement("a"); 
      a.href = `item_upload_detail.html?id=${item.id}`; 
      a.classList.add("item-card"); 

      a.innerHTML = `
        <img src="${item.image_path}" alt="${item.name}" class="item-image">
        <p class="item-name">${item.name}</p>
        <p class="item-level">레벨 ${item.req_lev}</p>
      `;
      container.appendChild(a);
    });
  });
});