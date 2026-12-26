// Package auctionui:
//
//	auctionapi.Config{UI: auctionui.New(auctionui.Config{BuyURL: "/shop#/checkout/"})}
//
// Routes: GET /auctions  /auctions/:id  /auctions/mine  /auctions/new  /auctions/admin
// Custom: Config{Title: "Sok Auctions", CSS: ":root{--primary:#7a1f3d}", Lang: "km", Texts: map[string]string{"Make a bid": "Offer"}}
package auctionui

import (
	"bytes"
	"embed"
	"encoding/json"
	"errors"
	"fmt"
	"html/template"
	"maps"
	"net/http"
	"strings"

	"github.com/gin-gonic/gin"
)

//go:embed web
var web embed.FS

// sheet [Private]: in every page, Firefox shows a page without style while it waits for a file.
//
//go:embed web/auction.css
var sheet string

var pageTemplate = template.Must(template.ParseFS(web, "web/page.html"))

// Config [Public]: settings of the pages.
type Config struct {
	Prefix   string            // "/auctions" (default)
	Title    string            // "Auctions" (default)
	Header   template.HTML     // storefrontui.Header(config), your own bar on top; "" -> one line with the title
	Theme    string            // "auto" (default) | "light" | "dark"
	Scale    float64           // 1 (default), 1.25 is bigger
	CSS      string            // ":root{--primary:#a30}"
	Lang     string            // "en" (default) | "km" | "vi" | "zh"
	Texts    map[string]string // {"Make a bid": "Offer"}, English text -> your text
	LoginURL string            // "/login" (default), to sign in
	HomeURL  string            // "/", link to the shop
	BuyURL   string            // "/shop#/checkout/", the ID of the auction is added; "" -> no button for the winner
	Files    string            // "/api/files", small pictures of file-api
}

// Module [Public]: pages for bidders, sellers and the staff.
type Module struct{ config Config }

// New [Public]: creates the pages.
func New(config Config) *Module {
	for value, fallback := range map[*string]string{&config.Prefix: "/auctions", &config.Title: "Auctions", &config.Theme: "auto", &config.Lang: "en", &config.LoginURL: "/login"} {
		if *value == "" {
			*value = fallback
		}
	}
	if config.Scale == 0 {
		config.Scale = 1
	}
	return &Module{config}
}

// Mount [Public]: mounts the pages; called by auction-api.
func (m *Module) Mount(router gin.IRouter, api, currency string) error {
	c := m.config
	if c.Theme != "auto" && c.Theme != "light" && c.Theme != "dark" {
		return fmt.Errorf("auction-ui: unknown Theme %q", c.Theme)
	}
	if !(c.Scale >= 0.5 && c.Scale <= 3) {
		return errors.New("auction-ui: Scale must be 0.5 to 3")
	}
	texts := map[string]string{}
	if c.Lang != "en" {
		source, err := web.ReadFile("web/" + c.Lang + ".json")
		if err != nil {
			return fmt.Errorf("auction-ui: unknown Lang %q", c.Lang)
		}
		if err := json.Unmarshal(source, &texts); err != nil {
			return fmt.Errorf("auction-ui: %w", err)
		}
	}
	maps.Copy(texts, c.Texts)
	base := ""
	if group, ok := router.(interface{ BasePath() string }); ok {
		base = strings.TrimRight(group.BasePath(), "/")
	}
	for path, mode := range map[string]string{"": "list", "/:id": "one", "/mine": "mine", "/new": "new", "/admin": "admin"} {
		var page bytes.Buffer
		if err := pageTemplate.Execute(&page, map[string]any{
			"Config": c, "Sheet": template.CSS(sheet), "CSS": template.CSS(c.CSS), "Mode": mode, "Base": base + c.Prefix,
			"Settings": map[string]any{"mode": mode, "api": base + api, "base": base + c.Prefix, "login": c.LoginURL, "lang": c.Lang, "texts": texts, "currency": currency, "buy": c.BuyURL, "files": c.Files},
		}); err != nil {
			return fmt.Errorf("auction-ui: %w", err)
		}
		router.GET(c.Prefix+path, func(g *gin.Context) { g.Data(http.StatusOK, "text/html; charset=utf-8", page.Bytes()) })
	}
	for name, kind := range map[string]string{"auction.css": "text/css; charset=utf-8", "auction.js": "text/javascript; charset=utf-8"} {
		data, err := web.ReadFile("web/" + name)
		if err != nil {
			return fmt.Errorf("auction-ui: %w", err)
		}
		router.GET(c.Prefix+"/web/"+name, func(g *gin.Context) {
			g.Header("Cache-Control", "no-cache")
			g.Header("X-Content-Type-Options", "nosniff")
			g.Data(http.StatusOK, kind, data)
		})
	}
	return nil
}
