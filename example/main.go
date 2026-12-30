// Demo of auction-ui: go run ./example, then open http://127.0.0.1:8132
package main

import (
	_ "embed"
	"html/template"
	"log"
	"net/http"
	"sync"
	"time"

	auctionui "github.com/SORNISITH/auction-ui"
	themeui "github.com/SORNISITH/theme-ui"
	"github.com/gin-gonic/gin"
)

//go:embed index.html
var pageText string

var page = template.Must(template.New("page").Parse(pageText))

type fakeAuction struct {
	ID         string `json:"id"`
	Title      string `json:"title"`
	StartCents int64  `json:"start_cents"`
	StepCents  int64  `json:"step_cents"`
	PriceCents int64  `json:"price_cents"`
	NextCents  int64  `json:"next_cents"`
	Bids       int64  `json:"bids"`
	StartsAt   int64  `json:"starts_at"`
	EndsAt     int64  `json:"ends_at"`
	Status     string `json:"status"`
	Now        int64  `json:"now"`
	Mine       bool   `json:"mine"`
	Leading    bool   `json:"leading"`
}

// check [Private]: stops the demo on a setup error.
func check(err error) {
	if err != nil {
		log.Fatal(err)
	}
}

func main() {
	var mu sync.Mutex
	now := time.Now()
	list := []fakeAuction{
		{ID: "auc1", Title: "Vintage Tea Pot", StartCents: 1000, StepCents: 100, PriceCents: 1200, NextCents: 1300, Bids: 2, StartsAt: now.Add(-time.Hour).UnixMilli(), EndsAt: now.Add(6 * time.Hour).UnixMilli(), Status: "open", Now: now.UnixMilli()},
		{ID: "auc2", Title: "Hand-carved Bowl", StartCents: 1500, StepCents: 200, PriceCents: 0, NextCents: 1500, Bids: 0, StartsAt: now.Add(-time.Hour).UnixMilli(), EndsAt: now.Add(12 * time.Hour).UnixMilli(), Status: "open", Now: now.UnixMilli(), Mine: true},
	}

	r := gin.New()
	check(themeui.New(themeui.Config{Router: r, Pick: func(c *gin.Context) themeui.Theme {
		name, _ := c.Cookie("theme")
		theme, _ := themeui.Find(name)
		return theme
	}}).Init())
	r.GET("/", func(c *gin.Context) {
		if name, set := c.GetQuery("theme"); set {
			if theme, ok := themeui.Find(name); ok {
				c.SetCookie("theme", theme.Name, 0, "/", "", false, true)
			} else {
				c.SetCookie("theme", "", -1, "/", "", false, true)
			}
			c.Redirect(http.StatusSeeOther, "/")
			return
		}
		name, _ := c.Cookie("theme")
		theme, _ := themeui.Find(name)
		c.Header("Content-Type", "text/html; charset=utf-8")
		if err := page.Execute(c.Writer, gin.H{"Themes": themeui.Themes, "Theme": theme}); err != nil {
			log.Print(err)
		}
	})

	api := r.Group("/api/auctions")
	api.GET("", func(c *gin.Context) {
		mu.Lock()
		defer mu.Unlock()
		c.JSON(http.StatusOK, list)
	})
	api.GET("/mine", func(c *gin.Context) {
		mu.Lock()
		defer mu.Unlock()
		c.JSON(http.StatusOK, list)
	})
	api.GET("/admin", func(c *gin.Context) {
		mu.Lock()
		defer mu.Unlock()
		c.JSON(http.StatusOK, list)
	})
	api.GET("/items", func(c *gin.Context) {
		c.JSON(http.StatusOK, []gin.H{{"id": "item3", "title": "Ceramic Cup"}})
	})
	api.GET("/:id", func(c *gin.Context) {
		mu.Lock()
		defer mu.Unlock()
		for _, a := range list {
			if a.ID == c.Param("id") {
				c.JSON(http.StatusOK, a)
				return
			}
		}
		c.Status(http.StatusNotFound)
	})
	api.POST("/:id/bids", func(c *gin.Context) {
		var in struct {
			Cents int64 `json:"cents"`
		}
		if err := c.ShouldBindJSON(&in); err != nil {
			c.JSON(http.StatusBadRequest, gin.H{"error": "wrong bid"})
			return
		}
		mu.Lock()
		defer mu.Unlock()
		for i := range list {
			if list[i].ID == c.Param("id") {
				list[i].PriceCents = in.Cents
				list[i].NextCents = in.Cents + list[i].StepCents
				list[i].Bids++
				list[i].Leading = true
				c.JSON(http.StatusOK, list[i])
				return
			}
		}
		c.Status(http.StatusNotFound)
	})

	check(auctionui.New(auctionui.Config{Prefix: "/auctions", HomeURL: "/"}).Mount(r, "/api/auctions", "USD"))
	check(r.Run("127.0.0.1:8132"))
}
