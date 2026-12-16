// studio.html 的舊網址轉到首頁，並保留 ?參數 與 #（登入信連結要靠它們）。
location.replace("./" + location.search + location.hash);
