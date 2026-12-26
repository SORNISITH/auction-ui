package auctionui

import (
	"encoding/json"
	"net/http/httptest"
	"regexp"
	"strings"
	"testing"

	"github.com/gin-gonic/gin"
)

func TestPages(t *testing.T) {
	gin.SetMode(gin.TestMode)
	r := gin.New()
	if err := New(Config{Title: "<b>Sok", Header: "<i>My bar</i>", Texts: map[string]string{"Bid": "</script>"}}).Mount(r.Group("/x"), "/api/auctions", "USD"); err != nil {
		t.Fatal(err)
	}
	for path, want := range map[string]string{"": "<i>My bar</i>", "/abc": `id="bid"`, "/mine": "object-fit", "/new": `id="sell"`, "/admin": `id="rows"`, "/web/auction.js": "fetch(", "/web/auction.css": ":root"} {
		w := httptest.NewRecorder()
		r.ServeHTTP(w, httptest.NewRequest("GET", "/x/auctions"+path, nil))
		if body := w.Body.String(); w.Code != 200 || !strings.Contains(body, want) || strings.Contains(body, "<b>Sok") || strings.Contains(body, `"</script>`) {
			t.Error(path, w.Code, body[:min(len(body), 300)])
		}
	}
	for _, wrong := range []Config{{Theme: "pink"}, {Scale: 9}, {Lang: "xx"}} {
		if New(wrong).Mount(gin.New(), "/api/auctions", "USD") == nil {
			t.Error("accepted: ", wrong)
		}
	}
}

func TestTexts(t *testing.T) {
	source, err := web.ReadFile("web/km.json")
	if err != nil {
		t.Fatal(err)
	}
	km := map[string]string{}
	if err := json.Unmarshal(source, &km); err != nil {
		t.Fatal(err)
	}
	page, _ := web.ReadFile("web/page.html")
	for _, found := range regexp.MustCompile(`data-t(?: hidden)?>([^<]+)<`).FindAllStringSubmatch(string(page), -1) {
		if km[found[1]] == "" {
			t.Error("not in km.json: ", found[1])
		}
	}
}

func TestLanguages(t *testing.T) {
	texts := map[string]map[string]string{}
	for _, lang := range []string{"km", "vi", "zh"} {
		source, err := web.ReadFile("web/" + lang + ".json")
		if err != nil {
			t.Fatal(err)
		}
		var all map[string]string
		if err := json.Unmarshal(source, &all); err != nil {
			t.Fatal(err)
		}
		texts[lang] = all
	}
	for key := range texts["km"] {
		if texts["vi"][key] == "" || texts["zh"][key] == "" {
			t.Errorf("%q is not in every language", key)
		}
	}
}
