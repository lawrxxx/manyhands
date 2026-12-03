// Review deadline and reclaim: an undecided grant goes back to the funder
// after the deadline, and only then, and only to the funder.
//
// Caller identity cannot be changed inside a revive() closure in this
// harness, so "someone else reclaims" is tested with real signers in
// tests/integration/manyhands.txtar instead.

// PKGPATH: gno.land/r/manyhands/scenarios
package scenarios

import (
	"chain"
	"chain/banker"
	"testing"

	"gno.land/r/manyhands/completion"
	"gno.land/r/manyhands/registry"
	"gno.land/r/manyhands/verification"
)

const (
	alice address = "g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5" // funder
	bob   address = "g1w4ek2u33ta047h6lta047h6lta047h6ldvdwpn" // reviewer
	carol address = "g1asqunlt68e9actkdwya7524znq7e2829s4ls6f" // outsider
	dave  address = "g1t52ut7xtztru2vu7x9pzswt7hfmzqnzayg246j" // grantee
)

var registryAddr = chain.PackageAddress("gno.land/r/manyhands/registry")

func deposit(from address, n int64) {
	c := chain.Coins{{"ugnot", n}}
	testing.SetOriginCaller(from)
	testing.SetOriginSend(c)
	testing.IssueCoins(registryAddr, c)
}

func balance(addr address) int64 {
	return banker.NewReadonlyBanker().GetCoins(addr).AmountOf("ugnot")
}

func expectFail(label string, fn func()) {
	r := revive(fn)
	if r == nil {
		println("FAIL (no error):", label)
		return
	}
	println("rejected:", label, "->", r)
}

func main(cur realm) {
	expectFail("review deadline of 0 days", func() {
		testing.SetOriginCaller(alice)
		testing.SetRealm(testing.NewUserRealm(alice))
		registry.Create(cross(cur), "Too short", "", dave, bob, 0)
	})
	expectFail("review deadline of 366 days", func() {
		testing.SetOriginCaller(alice)
		testing.SetRealm(testing.NewUserRealm(alice))
		registry.Create(cross(cur), "Too long", "", dave, bob, 366)
	})

	deposit(alice, 4_000_000)
	testing.SetOriginCaller(alice)
	testing.SetRealm(testing.NewUserRealm(alice))
	idA := registry.Create(cross(cur), "Ghosted milestone", "", dave, bob, 1)
	deposit(alice, 1_000_000)
	testing.SetOriginCaller(alice)
	testing.SetRealm(testing.NewUserRealm(alice))
	idB := registry.Create(cross(cur), "Late but approved", "", dave, bob, 1)
	println("held:", registry.Escrowed(), "| bank:", balance(registryAddr))

	expectFail("funder reclaims before the deadline", func() {
		testing.SetOriginCaller(alice)
		testing.SetRealm(testing.NewUserRealm(alice))
		registry.Reclaim(cross(cur), idA)
	})

	testing.SkipHeights(17281) // one day of 5s blocks, plus one
	println("deadline passed")

	expectFail("reclaim unknown milestone", func() {
		testing.SetOriginCaller(alice)
		testing.SetRealm(testing.NewUserRealm(alice))
		registry.Reclaim(cross(cur), 99)
	})

	aliceBefore := balance(alice)
	testing.SetOriginCaller(alice)
	testing.SetRealm(testing.NewUserRealm(alice))
	registry.Reclaim(cross(cur), idA)
	println("reclaimed:", registry.StatusOf(idA), "| funder got back:", balance(alice)-aliceBefore)

	expectFail("reclaim twice", func() {
		testing.SetOriginCaller(alice)
		testing.SetRealm(testing.NewUserRealm(alice))
		registry.Reclaim(cross(cur), idA)
	})

	expectFail("reviewer approves after reclaim", func() {
		testing.SetOriginCaller(bob)
		testing.SetRealm(testing.NewUserRealm(bob))
		verification.Approve(cross(cur), idA, "")
	})
	expectFail("grantee completes after reclaim", func() {
		testing.SetOriginCaller(dave)
		testing.SetRealm(testing.NewUserRealm(dave))
		completion.Complete(cross(cur), idA)
	})

	// The reviewer may still decide after the deadline, as long as the funder
	// has not reclaimed; a decision then closes the reclaim path.
	testing.SetOriginCaller(bob)
	testing.SetRealm(testing.NewUserRealm(bob))
	verification.Approve(cross(cur), idB, "late")
	testing.SetOriginCaller(alice)
	testing.SetRealm(testing.NewUserRealm(alice))
	expectFail("reclaim after approval", func() {
		testing.SetOriginCaller(alice)
		testing.SetRealm(testing.NewUserRealm(alice))
		registry.Reclaim(cross(cur), idB)
	})

	println("held:", registry.Escrowed(), "| bank:", balance(registryAddr))
	println(registry.StatsJSON())
}

// Output:
// rejected: review deadline of 0 days -> review deadline must be between 1 and 365 days
// rejected: review deadline of 366 days -> review deadline must be between 1 and 365 days
// held: 5000000 | bank: 5000000
// rejected: funder reclaims before the deadline -> milestone 1 is still within its review deadline
// deadline passed
// rejected: reclaim unknown milestone -> unknown milestone: 99
// reclaimed: reclaimed | funder got back: 4000000
// rejected: reclaim twice -> milestone 1 can no longer be reclaimed (status: reclaimed)
// rejected: reviewer approves after reclaim -> milestone 1 is not awaiting verification (status: reclaimed)
// rejected: grantee completes after reclaim -> milestone 1 has not been approved by the verification realm
// rejected: reclaim after approval -> milestone 2 can no longer be reclaimed (status: approved)
// held: 1000000 | bank: 1000000
// {"total":2,"awaitingVerification":0,"approved":1,"rejected":0,"completed":0,"reclaimed":1,"events":4,"escrowed":1000000,"holdings":1000000,"paidOut":0,"refunded":4000000}
