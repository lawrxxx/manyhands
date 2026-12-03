// Every rule the realms enforce, exercised as real users and realms.
//
// testing.SetRealm applies to the frame that calls it, so each call below
// sets the acting user right before crossing. revive() captures a panic that
// crossed a realm boundary (test mode only); on-chain the same panic aborts
// the whole transaction (see tests/integration).

// PKGPATH: gno.land/r/manyhands/scenarios
package scenarios

import (
	"testing"

	"gno.land/r/manyhands/completion"
	"gno.land/r/manyhands/registry"
	"gno.land/r/manyhands/verification"
)

const (
	alice address = "g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5" // creator
	bob   address = "g1w4ek2u33ta047h6lta047h6lta047h6ldvdwpn" // assigned verifier
	carol address = "g1qhuef2pm6xwzgk4zle0ws5q52hcd54swq0ag2z" // outsider
)

func expectFail(label string, fn func()) {
	r := revive(fn)
	if r == nil {
		println("FAIL (no error):", label)
		return
	}
	println("rejected:", label, "->", r)
}

func main(cur realm) {
	testing.SetRealm(testing.NewUserRealm(alice))
	id := registry.Create(cross(cur), "Quarterly audit", "", bob)
	println("created", id, "by alice:", registry.CreatorOf(id) == alice)

	// Input validation.
	expectFail("empty title", func() {
		testing.SetRealm(testing.NewUserRealm(alice))
		registry.Create(cross(cur), "  ", "", bob)
	})
	expectFail("invalid verifier", func() {
		testing.SetRealm(testing.NewUserRealm(alice))
		registry.Create(cross(cur), "Valid title", "", address("nope"))
	})
	expectFail("control characters", func() {
		testing.SetRealm(testing.NewUserRealm(alice))
		registry.Create(cross(cur), "bad\ntitle", "", bob)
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
		testing.SetRealm(testing.NewUserRealm(alice))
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
		testing.SetRealm(testing.NewUserRealm(alice))
		registry.RecordCompletion(cross(cur), id, alice)
	})
	println("still awaiting:", registry.StatusOf(id), "| B decision:", verification.HasDecision(id), "| C completed:", completion.IsCompleted(id))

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
	expectFail("non-creator completes", func() {
		testing.SetRealm(testing.NewUserRealm(bob))
		completion.Complete(cross(cur), id)
	})

	testing.SetRealm(testing.NewUserRealm(alice))
	completion.Complete(cross(cur), id)
	println("completed:", registry.StatusOf(id))

	expectFail("complete twice", func() {
		testing.SetRealm(testing.NewUserRealm(alice))
		completion.Complete(cross(cur), id)
	})

	// Rejection path: a rejected workflow can never be completed.
	testing.SetRealm(testing.NewUserRealm(alice))
	id2 := registry.Create(cross(cur), "Vendor onboarding", "Needs legal review", bob)
	testing.SetRealm(testing.NewUserRealm(bob))
	verification.Reject(cross(cur), id2, "missing contract")
	println("rejected:", registry.StatusOf(id2), "| approved in B:", verification.IsApproved(id2))

	expectFail("approve after rejection", func() {
		testing.SetRealm(testing.NewUserRealm(bob))
		verification.Approve(cross(cur), id2, "")
	})
	expectFail("complete rejected workflow", func() {
		testing.SetRealm(testing.NewUserRealm(alice))
		completion.Complete(cross(cur), id2)
	})

	println(registry.StatsJSON())
}

// Output:
// created 1 by alice: true
// rejected: empty title -> title must be at least 3 characters
// rejected: invalid verifier -> invalid verifier address: nope
// rejected: control characters -> title contains control characters
// rejected: verify unknown workflow -> unknown workflow: 99
// rejected: verify id 0 -> unknown workflow: 0
// rejected: complete unknown workflow -> unknown workflow: 99
// rejected: complete before approval -> workflow 1 has not been approved by the verification realm
// rejected: outsider approves -> unauthorized: only the assigned verifier g1w4ek2u33ta047h6lta047h6lta047h6ldvdwpn can verify this workflow
// rejected: creator approves own workflow (not the assigned verifier) -> unauthorized: only the assigned verifier g1w4ek2u33ta047h6lta047h6lta047h6ldvdwpn can verify this workflow
// rejected: user calls registry.RecordVerification -> unauthorized: only gno.land/r/manyhands/verification may call this, got g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5
// rejected: user calls registry.RecordCompletion -> unauthorized: only gno.land/r/manyhands/completion may call this, got g1jg8mtutu9khhfwc4nxmuhcpftf0pajdhfvsqf5
// still awaiting: awaiting_verification | B decision: false | C completed: false
// rejected: reject without reason -> a rejection reason is required
// approved: approved
// rejected: verify twice -> workflow 1 has already been verified
// rejected: non-creator completes -> unauthorized: only the workflow creator can complete it
// completed: completed
// rejected: complete twice -> workflow 1 is already completed
// rejected: rejected | approved in B: false
// rejected: approve after rejection -> workflow 2 has already been verified
// rejected: complete rejected workflow -> workflow 2 has not been approved by the verification realm
// {"total":2,"awaitingVerification":0,"approved":0,"rejected":1,"completed":1,"events":5}
