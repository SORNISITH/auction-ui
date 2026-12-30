# auction-ui: Pages for auction-api

**[Example](https://sornisith.github.io/example/auction-ui)**

Pages to bid, to sell and to see what you won, with a clock that counts down. The staff has a list of all auctions. English and Khmer.

![Open auctions](screenshot.png)

## Configuration

```go
auctionapi.Config{UI: auctionui.New(auctionui.Config{Title: "Sok Auctions", BuyURL: "/shop#/checkout/"})}
```

### Config

| Field | Type | Default |
| --- | --- | --- |
| `Prefix` | `string` | `"/auctions"` |
| `Header` | `template.HTML` | none; `storefrontui.Header(config)`: your own bar with logo and links |
| `Title` | `string` | `"Auctions"` |
| `Theme` | `string` | `"auto"`, `"light"`, `"dark"` |
| `Scale` | `float64` | `1` |
| `CSS` | `string` | none |
| `Lang` | `string` | `"en"`, `"km"`, `"vi"`, `"zh"` |
| `Texts` | `map[string]string` | none; changes a text |
| `LoginURL` | `string` | `"/login"` |
| `HomeURL` | `string` | none; link to the shop |
| `BuyURL` | `string` | none; the ID of the won auction is added |
| `Files` | `string` | none; `"/api/files"`: small pictures of `file-api` |

## Custom

```go
auctionui.Config{
	CSS:   ":root{--primary:#7a1f3d}",
	Texts: map[string]string{"Make a bid": "Offer"}, // all texts: web/km.json
}
```

## API

- `auctionui.New(config Config) *Module`
- `(m *Module) Mount(router gin.IRouter, api, currency string) error`: called by `auction-api`

## Endpoints

| Method | Path | Returns |
| --- | --- | --- |
| `GET` | `/auctions` | open auctions |
| `GET` | `/auctions/:id` | one auction |
| `GET` | `/auctions/mine` | my bids and what I sell |
| `GET` | `/auctions/new?item=ID` | start an auction |
| `GET` | `/auctions/admin` | all auctions, data needs `auctionapi.Config{Admin}` |
| `GET` | `/auctions/web/auction.css` `/auctions/web/auction.js` | style and script |

## Theme

Colors, font, gap, corners, borders and shadows come from [theme-ui](https://github.com/SORNISITH/theme-ui). Without it: the default look, light or dark.

```go
themeui.New(themeui.Config{Router: router, Theme: themeui.Nord}).Init() // all UI modules
auctionui.Config{CSS: themeui.Dracula.CSS()}                            // only this one
```

## Limits

- The page of an auction asks for the new price every 5 seconds.
