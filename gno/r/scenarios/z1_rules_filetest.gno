// Every rule the realms enforce, exercised as real users and realms.
//
// testing.SetRealm applies to the frame that calls it, so each call below
// sets the acting user right before crossing. revive() captures a panic that
// crossed a realm boundary (test mode only); on-chain the same panic aborts
// the whole transaction (see tests/integration).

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
	bob   address = "g1w4ek2u33ta047h6lta047h6lta047h6ldvdwpn" // assigned reviewer
	carol address = "g1asqunlt68e9actkdwya7524znq7e2829s4ls6f" // outsider
	dave  address = "g1t52ut7xtztru2vu7x9pzswt7hfmzqnzayg246j" // grantee
)

var registryAddr = chain.PackageAddress("gno.land/r/manyhands/registry")

// deposit simulates the coins a funder sends with registry.Create.
func deposit(from address, coins chain.Coins) {
	testing.SetOriginCaller(from)
	testing.SetOriginSend(coins)
	testing.IssueCoins(registryAddr, coins)
}

func ugnot(n int64) chain.Coins { return chain.Coins{{"ugnot", n}} }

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
	deposit(alice, ugnot(3_000_000))
	testing.SetRealm(testing.NewUserRealm(alice))
	id := registry.Create(cross(cur), "Quarterly audit", "", dave, bob, 30)
	println("created", id, "by alice:", registry.CreatorOf(id) == alice, "| escrow:", registry.Escrowed())

	// The escrow checks (no grant, wrong denom, below minimum, created through
	// another realm) need a real direct user call, so they are covered on a
	// real node in tests/integration/manyhands.txtar.

	// Input validation.
	expectFail("empty title", func() {
		testing.SetRealm(testing.NewUserRealm(alice))
		registry.Create(cross(cur), "  ", "", dave, bob, 30)
	})
	expectFail("invalid verifier", func() {
		testing.SetRealm(testing.NewUserRealm(alice))
		registry.Create(cross(cur), "Valid title", "", dave, address("nope"), 30)
	})
	expectFail("invalid grantee", func() {
		testing.SetRealm(testing.NewUserRealm(alice))
		registry.Create(cross(cur), "Valid title", "", address("nope"), bob, 30)
	})
	expectFail("control characters", func() {
		testing.SetRealm(testing.NewUserRealm(alice))
		registry.Create(cross(cur), "bad\ntitle", "", dave, bob, 30)
	})

	// Unknown workflow ids.
	expectFail("verify unknown workflow", func() {
		testing.SetRealm(testing.NewUserRealm(bob))
		verification.Approve(cross(cur), 99, "")
	})
	expectFail("verify id 0", func() {
		testing.SetRealm(testing.NewUserRealm(bob))
		verification.Approve(cross(cur), 0, "")
	})
	expectFail("complete unknown workflow", func() {
		testing.SetRealm(testing.NewUserRealm(alice))
		completion.Complete(cross(cur), 99)
	})

	// Completion before approval.
	expectFail("complete before approval", func() {
		testing.SetRealm(testing.NewUserRealm(dave))
		completion.Complete(cross(cur), id)
	})

	// Unauthorised verification.
	expectFail("outsider approves", func() {
		testing.SetRealm(testing.NewUserRealm(carol))
		verification.Approve(cross(cur), id, "")
	})
	expectFail("creator approves own workflow (not the assigned verifier)", func() {
		testing.SetRealm(testing.NewUserRealm(alice))
		verification.Approve(cross(cur), id, "")
	})

	// Bypassing realms B and C by calling the registry directly.
	expectFail("user calls registry.RecordVerification", func() {
		testing.SetRealm(testing.NewUserRealm(bob))
		registry.RecordVerification(cross(cur), id, true, bob)
	})
	expectFail("user calls registry.RecordCompletion", func() {
		testing.SetRealm(testing.NewUserRealm(dave))
		registry.RecordCompletion(cross(cur), id, dave)
	})
	println("still awaiting:", registry.StatusOf(id), "| B decision:", verification.HasDecision(id), "| C completed:", completion.IsCompleted(id), "| registry holds:", balance(registryAddr))

	// Approval, then invalid transitions after approval.
	expectFail("reject without reason", func() {
		testing.SetRealm(testing.NewUserRealm(bob))
		verification.Reject(cross(cur), id, " ")
	})
	testing.SetRealm(testing.NewUserRealm(bob))
	verification.Approve(cross(cur), id, "")
	println("approved:", registry.StatusOf(id))

	expectFail("verify twice", func() {
		testing.SetRealm(testing.NewUserRealm(bob))
		verification.Reject(cross(cur), id, "changed my mind")
	})
	expectFail("funder completes (not the grantee)", func() {
		testing.SetRealm(testing.NewUserRealm(alice))
		completion.Complete(cross(cur), id)
	})
	expectFail("reviewer completes (not the grantee)", func() {
		testing.SetRealm(testing.NewUserRealm(bob))
		completion.Complete(cross(cur), id)
	})

	testing.SetRealm(testing.NewUserRealm(dave))
	completion.Complete(cross(cur), id)
	println("completed:", registry.StatusOf(id), "| grantee paid:", balance(dave), "| registry holds:", balance(registryAddr))

	expectFail("complete twice (second payout)", func() {
		testing.SetRealm(testing.NewUserRealm(dave))
		completion.Complete(cross(cur), id)
	})

	// Rejection path: a rejected workflow can never be completed.
	// It is refunded to the funder in the same transaction as the rejection.
	aliceBefore := balance(alice)
	deposit(alice, ugnot(2_000_000))
	testing.SetRealm(testing.NewUserRealm(alice))
	id2 := registry.Create(cross(cur), "Vendor onboarding", "Needs legal review", dave, bob, 30)
	testing.SetRealm(testing.NewUserRealm(bob))
	verification.Reject(cross(cur), id2, "missing contract")
	println("rejected:", registry.StatusOf(id2), "| approved in B:", verification.IsApproved(id2),
		"| funder refunded:", balance(alice)-aliceBefore, "| registry holds:", balance(registryAddr))

	expectFail("approve after rejection", func() {
		testing.SetRealm(testing.NewUserRealm(bob))
		verification.Approve(cross(cur), id2, "")
	})
	expectFail("complete rejected workflow", func() {
		testing.SetRealm(testing.NewUserRealm(dave))
		completion.Complete(cross(cur), id2)
	})

	println(registry.StatsJSON())
}

// Output:
// created 1 by alice: true | escrow: 3000000
// rejected: empty title -> title must be at least 3 characters
// rejected: invalid verifier -> invalid reviewer address: nope
// rejected: invalid grantee -> invalid grantee address: nope
// rejected: control characters -> title contains control characters
// rejected: verify unknown workflow -> unknown milestone: 99
// rejected: verify id 0 -> unknown milestone: 0
// rejected: complete unknown workflow -> unknown milestone: 99
// rejected: complete before approval -> milestone 1 has not been approved by the verification realm
// rejected: outsider approves -> unauthorized: only the assigned reviewer g1w4ek2u33ta047h6lta047h6lta047h6ldvdwpn can review this milestone
// rejected: creator approves own workflow (not the assigned verifier) -> unauthorized: only the assigned reviewer g1w4ek2u33ta047h6lta047h6lta047h6ldvdwpn can review this milestone
// rejected: user calls registry.RecordVerification -> unauthorized: only gno.land/r/manyhands/verification may call this, got g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5
// rejected: user calls registry.RecordCompletion -> unauthorized: only gno.land/r/manyhands/completion may call this, got g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5
// still awaiting: awaiting_verification | B decision: false | C completed: false | registry holds: 3000000
// rejected: reject without reason -> a rejection reason is required
// approved: approved
// rejected: verify twice -> milestone 1 has already been verified
// rejected: funder completes (not the grantee) -> unauthorized: only the grantee can complete this milestone and claim the payout
// rejected: reviewer completes (not the grantee) -> unauthorized: only the grantee can complete this milestone and claim the payout
// completed: completed | grantee paid: 3000000 | registry holds: 0
// rejected: complete twice (second payout) -> milestone 1 is already completed
// rejected: rejected | approved in B: false | funder refunded: 2000000 | registry holds: 0
// rejected: approve after rejection -> milestone 2 has already been verified
// rejected: complete rejected workflow -> milestone 2 has not been approved by the verification realm
// {"total":2,"awaitingVerification":0,"approved":0,"rejected":1,"completed":1,"reclaimed":0,"events":5,"escrowed":0,"holdings":0,"paidOut":3000000,"refunded":2000000}
