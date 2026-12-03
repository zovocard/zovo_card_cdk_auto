package cardplatform

import "testing"

func TestGrokPaymentCountry(t *testing.T) {
	cases := map[string]string{"": "US", "hk": "HK", " NG ": "NG", "MX": "MX", "BR": "BR", "IL": "IL", "PH": "US", "JP": "US"}
	for in, want := range cases {
		if got := GrokPaymentCountry(in); got != want {
			t.Fatalf("GrokPaymentCountry(%q)=%q want %q", in, got, want)
		}
	}
}
